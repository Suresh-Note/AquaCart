package `in`.aquacart.shopping

import android.app.*
import android.app.job.*
import android.content.*
import android.os.Build
import android.util.Log
import androidx.core.app.NotificationCompat
import androidx.core.content.FileProvider
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import java.util.concurrent.Executors
import java.util.concurrent.Future

class UpdateProvider : FileProvider()

internal object UpdateChecks {
    private const val channel = "app_updates"
    private const val jobId = 49271
    private const val noticeId = 49272
    val worker = Executors.newSingleThreadExecutor()

    fun start(ctx: Context) {
        val manager = ctx.getSystemService(NotificationManager::class.java)
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(NotificationChannel(channel, "App updates", NotificationManager.IMPORTANCE_DEFAULT))
        }
        val scheduler = ctx.getSystemService(JobScheduler::class.java)
        if (scheduler.getPendingJob(jobId) == null) {
            val job = JobInfo.Builder(jobId, ComponentName(ctx, UpdateJob::class.java))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .setPeriodic(6 * 60 * 60 * 1000L)
                .build()
            scheduler.schedule(job)
        }
        worker.execute { checkRelease(ctx, false) }
    }

    @Synchronized
    fun checkRelease(ctx: Context, periodic: Boolean) {
        try {
            val manager = ctx.getSystemService(NotificationManager::class.java)
            if (!manager.areNotificationsEnabled()) return
            if (Build.VERSION.SDK_INT >= 26 && manager.getNotificationChannel(channel)?.importance == NotificationManager.IMPORTANCE_NONE) return
            val prefs = ctx.getSharedPreferences("release-alerts", Context.MODE_PRIVATE)
            val now = System.currentTimeMillis()
            if (!periodic && now - prefs.getLong("checked", 0) in 0L until 15*60*1000L &&
                prefs.getString("installed", "") == BuildConfig.VERSION_NAME) return
            val update = Releases.latest()
            prefs.edit().putLong("checked", now).putString("installed", BuildConfig.VERSION_NAME).apply()
            if (update == null) {
                manager.cancel(noticeId)
                java.io.File(ctx.cacheDir, "app-updates").listFiles()?.forEach { it.delete() }
                return
            }
            if (prefs.getString("notified", "") == update.version) return
            val open = PendingIntent.getActivity(ctx, noticeId, Intent(ctx, UpdateActivity::class.java),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            val notification = NotificationCompat.Builder(ctx, channel)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle("AquaCart " + update.version + " is available")
                .setContentText("Tap to review and install the latest update.")
                .setContentIntent(open)
                .setAutoCancel(true)
                .setOnlyAlertOnce(true)
                .build()
            manager.notify(noticeId, notification)
            prefs.edit().putString("notified", update.version).apply()
        } catch (e: Exception) {
            Log.w("AquaCartUpdate", "Check deferred: " + e.javaClass.simpleName)
        }
    }
}

class UpdateJob : JobService() {
    private var task: Future<*>? = null
    override fun onStartJob(params: JobParameters): Boolean {
        task = UpdateChecks.worker.submit {
            UpdateChecks.checkRelease(applicationContext, true)
            if (!Thread.currentThread().isInterrupted) jobFinished(params, false)
        }
        return true
    }
    override fun onStopJob(params: JobParameters): Boolean {
        task?.cancel(true)
        return true
    }
}

class UpdateModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
    override fun getName() = "AquaCartUpdates"
    @ReactMethod fun check() {
        ctx.runOnUiQueueThread {
            ctx.currentActivity?.let { it.startActivity(Intent(it, UpdateActivity::class.java)) }
        }
    }
    @ReactMethod fun schedule() {
        try { UpdateChecks.start(ctx.applicationContext) }
        catch (e: Exception) { Log.w("AquaCartUpdate", "Scheduling unavailable") }
    }
}

class UpdatePackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> =
        listOf(UpdateModule(reactContext))
    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
