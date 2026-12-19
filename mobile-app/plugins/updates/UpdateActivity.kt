package `in`.aquacart.shopping

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.Uri
import android.os.*
import android.provider.Settings
import android.view.*
import android.widget.*
import androidx.core.content.FileProvider
import java.io.File
import java.util.concurrent.Executors
import java.util.concurrent.Future

class UpdateActivity : Activity() {
    private val worker = Executors.newSingleThreadExecutor()
    private var task: Future<*>? = null
    private var pending: Release? = null
    private lateinit var heading: TextView
    private lateinit var message: TextView
    private lateinit var progress: ProgressBar
    private lateinit var action: Button
    private lateinit var cancel: Button
    private val blue = Color.rgb(6,72,166)
    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        requestWindowFeature(Window.FEATURE_NO_TITLE)
        setFinishOnTouchOutside(false)
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.WHITE)
            setPadding(dp(22), dp(22), dp(22), dp(12))
        }
        fun label(size: Float, color: Int, bold: Boolean) = TextView(this).apply {
            textSize = size
            setTextColor(color)
            if (bold) setTypeface(Typeface.DEFAULT, Typeface.BOLD)
            setPadding(0,0,0,dp(12))
            content.addView(this)
        }
        label(16f, blue, true).text = "AquaCart  ·  App updates"
        heading = label(21f, Color.rgb(16,39,68), true)
        message = label(16f, Color.rgb(49,71,97), false)
        progress = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal)
        content.addView(progress, -1, dp(12))
        val buttons = LinearLayout(this).apply { gravity = Gravity.END; setPadding(0,dp(12),0,0) }
        cancel = Button(this, null, android.R.attr.borderlessButtonStyle).apply {
            setOnClickListener { finish() }
            setTextColor(blue)
            isAllCaps = false
        }
        action = Button(this).apply {
            setTextColor(Color.WHITE)
            backgroundTintList = android.content.res.ColorStateList.valueOf(Color.rgb(0,117,104))
            isAllCaps = false
        }
        buttons.addView(cancel)
        buttons.addView(action)
        content.addView(buttons)
        setContentView(ScrollView(this).apply { addView(content) })
        window.setLayout(minOf(dp(400), (resources.displayMetrics.widthPixels * .91).toInt()), -2)
        checkLatest()
    }

    private fun render(title: String, body: String, button: String? = null, next: () -> Unit = {}) {
        heading.text = title
        message.text = body
        cancel.text = if (button == null) "Cancel" else if (button == "Update") "Later" else "Close"
        progress.visibility = if (button == null) View.VISIBLE else View.GONE
        progress.isIndeterminate = true
        action.visibility = if (button.isNullOrEmpty()) View.GONE else View.VISIBLE
        action.text = button
        action.setOnClickListener { next() }
    }

    private fun ui(block: () -> Unit) = runOnUiThread { if (!isFinishing && !isDestroyed) block() }

    private fun checkLatest() {
        render("Checking for updates…", "Installed version " + BuildConfig.VERSION_NAME)
        task = worker.submit {
            try {
                val release = Releases.latest()
                ui {
                    if (release == null) render("You’re up to date", "AquaCart " + BuildConfig.VERSION_NAME + " is installed.", "")
                    else render("Update to " + release.version + "?",
                        "Download " + (release.size / 1_000_000 + 1) + " MB from AquaCart on GitHub. Android will ask you to confirm installation.", "Update") {
                        requestInstall(release)
                    }
                }
            } catch (e: Exception) {
                ui { render("Couldn’t check for updates", "Check your connection and try again.", "Retry", ::checkLatest) }
            }
        }
    }

    private fun permitted() = Build.VERSION.SDK_INT < 26 || packageManager.canRequestPackageInstalls()
    private fun requestInstall(release: Release) {
        if (permitted()) return download(release)
        render("Allow this update", "Android needs permission for AquaCart to open the installer. Allow this source in Settings, then return here.", "Settings") {
            try {
                pending = release
                startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + packageName)))
            } catch (e: Exception) {
                pending = null
                render("Settings unavailable", "Use the official AquaCart GitHub release to install this version manually.", "")
            }
        }
    }

    override fun onResume() {
        super.onResume()
        val release = pending ?: return
        pending = null
        if (permitted()) download(release)
    }

    private fun download(release: Release) {
        render("Downloading AquaCart", "Starting download…")
        progress.isIndeterminate = false
        progress.progress = 0
        task = worker.submit {
            try {
                val apk = Releases.download(this, release) { percent ->
                    ui {
                        progress.progress = percent
                        message.text = if (percent == 100) "Verifying package…" else "$percent% downloaded"
                    }
                }
                ui { install(apk) }
            } catch (e: Exception) {
                ui { render("Update stopped", "The download failed or could not be verified. Your current app is unchanged.", "Retry", ::checkLatest) }
            }
        }
    }

    private fun install(file: File) {
        try {
            val uri = FileProvider.getUriForFile(this, packageName + ".updates", file)
            startActivity(Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            })
            finish()
        } catch (e: Exception) {
            render("Installer unavailable", "Check the installation permission for AquaCart.", "Retry", ::checkLatest)
        }
    }

    override fun onDestroy() {
        task?.cancel(true)
        worker.shutdownNow()
        super.onDestroy()
    }
}
