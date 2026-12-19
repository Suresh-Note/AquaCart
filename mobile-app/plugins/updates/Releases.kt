package `in`.aquacart.shopping

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.URL
import java.security.MessageDigest
import javax.net.ssl.HttpsURLConnection

internal data class Release(val version: String, val size: Long, val digest: String) {
    val url get() = "https://github.com/Suresh-Note/AquaCart/releases/download/v$version/AquaCart.apk"
}

internal object Releases {
    private val versionPattern = Regex("""(0|[1-9][0-9]{0,7})\.(0|[1-9][0-9]{0,7})\.(0|[1-9][0-9]{0,7})""")
    private const val endpoint = "https://api.github.com/repos/Suresh-Note/AquaCart/releases/latest"
    private fun connect(url: String) = (URL(url).openConnection() as HttpsURLConnection).apply {
        connectTimeout = 12000
        readTimeout = 30000
        useCaches = false
        setRequestProperty("User-Agent", "AquaCart-Android/" + BuildConfig.VERSION_NAME)
        setRequestProperty("Accept-Encoding", "identity")
    }

    fun latest(): Release? {
        val connection = connect(endpoint)
        try {
            if (connection.responseCode != 200) throw IOException("Release unavailable")
            val json = JSONObject(connection.inputStream.bufferedReader().use { it.readText() })
            require(!json.getBoolean("draft") && !json.getBoolean("prerelease"))
            val tag = json.getString("tag_name")
            val version = tag.removePrefix("v")
            require(tag.startsWith("v") && versionPattern.matches(version))
            val installed = BuildConfig.VERSION_NAME.split('.').map { it.toInt() }
            val candidate = version.split('.').map { it.toInt() }
            val diff = candidate.indices.firstOrNull { installed[it] != candidate[it] } ?: return null
            if (candidate[diff] < installed[diff]) return null
            val assets = json.getJSONArray("assets")
            val apk = (0 until assets.length()).map { assets.getJSONObject(it) }
                .single { it.getString("name") == "AquaCart.apk" && it.getString("state") == "uploaded" }
            val release = Release(version, apk.getLong("size"), apk.getString("digest"))
            require(release.size in 1L..250_000_000L)
            require(release.digest.matches(Regex("sha256:[0-9a-f]{64}")))
            require(apk.getString("browser_download_url") == release.url)
            return release
        } finally {
            connection.disconnect()
        }
    }

    @Suppress("DEPRECATION")
    fun download(ctx: Context, release: Release, progress: (Int) -> Unit): File {
        val dir = File(ctx.cacheDir, "app-updates").apply { mkdirs() }
        val temp = File.createTempFile("update-", ".apk", dir)
        val connection = connect(release.url)
        try {
            if (connection.responseCode != 200) throw IOException("Download unavailable")
            require(connection.url.protocol == "https")
            val digest = MessageDigest.getInstance("SHA-256")
            var total = 0L
            var last = -1
            connection.inputStream.buffered().use { input ->
                temp.outputStream().buffered().use { output ->
                    val buffer = ByteArray(65536)
                    while (true) {
                        if (Thread.currentThread().isInterrupted) throw InterruptedException()
                        val n = input.read(buffer)
                        if (n < 0) break
                        total += n
                        require(total <= release.size)
                        digest.update(buffer, 0, n)
                        output.write(buffer, 0, n)
                        val percent = (100 * total / release.size).toInt()
                        if (percent != last) progress(percent)
                        last = percent
                    }
                }
            }
            require(total == release.size)
            val checksum = digest.digest().joinToString("") { "%02x".format(it) }
            require(release.digest == "sha256:$checksum")
            val pm = ctx.packageManager
            val candidate = requireNotNull(pm.getPackageArchiveInfo(temp.path, PackageManager.GET_SIGNATURES))
            val current = pm.getPackageInfo(ctx.packageName, PackageManager.GET_SIGNATURES)
            require(candidate.packageName == ctx.packageName && candidate.versionName == release.version)
            require(if (Build.VERSION.SDK_INT >= 28) candidate.longVersionCode > current.longVersionCode
                    else candidate.versionCode > current.versionCode)
            require(!current.signatures.isNullOrEmpty() && current.signatures.contentEquals(candidate.signatures))
            val apk = File(dir, "AquaCart.apk")
            check(temp.renameTo(apk))
            return apk
        } finally {
            connection.disconnect()
            temp.delete()
        }
    }
}
