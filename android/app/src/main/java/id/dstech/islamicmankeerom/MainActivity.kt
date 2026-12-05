package id.dstech.islamicmankeerom

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.content.ContentValues
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.widget.Toast
import java.io.File
import android.os.Bundle
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import java.io.IOException

class MainActivity : Activity() {

    private lateinit var webView: WebView
    private var halamanGagal: String = "$BACKEND_URL/app/"
    private var pendingGeoCb: GeolocationPermissions.Callback? = null
    private var pendingGeoOrigin: String? = null
    private var pendingWebReq: PermissionRequest? = null
    private var pilihBerkasCb: ValueCallback<Array<Uri>>? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        // Status bar dan navigation bar ikut tema HP: malam hitam dengan ikon putih, siang putih dengan ikon gelap
        val malam = (resources.configuration.uiMode and android.content.res.Configuration.UI_MODE_NIGHT_MASK) ==
            android.content.res.Configuration.UI_MODE_NIGHT_YES
        if (malam) {
            window.statusBarColor = android.graphics.Color.BLACK
            window.navigationBarColor = android.graphics.Color.BLACK
            window.decorView.systemUiVisibility = window.decorView.systemUiVisibility and android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
        } else {
            window.statusBarColor = android.graphics.Color.WHITE
            window.navigationBarColor = android.graphics.Color.WHITE
            window.decorView.systemUiVisibility = window.decorView.systemUiVisibility or android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        }

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true              // untuk menyimpan tema gelap/terang
            setGeolocationEnabled(true)           // GPS untuk radius
            allowFileAccess = false
            mediaPlaybackRequiresUserGesture = false
            cacheMode = WebSettings.LOAD_DEFAULT
        }

        webView.webViewClient = object : WebViewClient() {
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                // Gagal memuat halaman utama: tampilkan pesan koneksi, bukan halaman error bawaan
                if (request.isForMainFrame) {
                    halamanGagal = request.url.toString()
                    view.loadUrl("file:///android_asset/offline.html")
                }
            }

            // Seluruh tampilan (HTML, JS, CSS, font, pustaka) di <BACKEND_URL>/app/ dilayani dari dalam APK, jadi bisa dibuka tanpa internet.
            // Hanya panggilan API dan foto yang ke server.
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                asetLokal(request.url) ?: super.shouldInterceptRequest(view, request)

            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                val url = request.url.toString()
                // Tombol "Coba lagi" di halaman offline memuat ulang halaman yang gagal
                if (url.startsWith("klretry://")) {
                    view.loadUrl(halamanGagal)
                    return true
                }
                // Halaman lokal (offline) dan API backend tetap di dalam WebView
                if (url.startsWith("file:///android_asset/") || url.startsWith(BACKEND_URL)) {
                    return false
                }
                // Tautan lain dibuka di browser
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
                return true
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onGeolocationPermissionsShowPrompt(
                origin: String,
                callback: GeolocationPermissions.Callback
            ) {
                if (hasPerm(Manifest.permission.ACCESS_FINE_LOCATION)) {
                    callback.invoke(origin, true, false)
                } else {
                    pendingGeoOrigin = origin
                    pendingGeoCb = callback
                    requestPerms()
                }
            }

            // Pilih berkas (foto menu, impor CSV/XLSX)
            override fun onShowFileChooser(
                view: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean {
                pilihBerkasCb?.onReceiveValue(null)
                pilihBerkasCb = callback
                return try {
                    val tipe = params.acceptTypes.filter { it.isNotBlank() }
                    val lembar = tipe.any { it.contains("csv", true) || it.contains("xlsx", true) || it.contains("spreadsheet", true) }
                    val intent = if (lembar) {
                        // Pemilih berkas hanya mengenali tipe MIME. CSV dan XLSX dilaporkan dengan banyak tipe berbeda, jadi semua tipe lembar kerja disebut.
                        Intent(Intent.ACTION_GET_CONTENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "*/*"
                            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf(
                                "text/csv", "text/comma-separated-values", "application/csv", "text/plain",
                                "application/vnd.ms-excel",
                                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                                "application/octet-stream"
                            ))
                        }
                    } else params.createIntent()
                    startActivityForResult(intent, REQ_BERKAS)
                    true
                } catch (e: Exception) {
                    pilihBerkasCb = null
                    callback.onReceiveValue(null)
                    false
                }
            }

            override fun onPermissionRequest(request: PermissionRequest) {
                // Kamera untuk memindai QR tamu
                if (hasPerm(Manifest.permission.CAMERA)) {
                    request.grant(request.resources)
                } else {
                    pendingWebReq = request
                    requestPerms()
                }
            }
        }

        webView.addJavascriptInterface(JembatanAndroid(), "Android")
        webView.loadUrl("$BACKEND_URL/app/")
    }

    // Permintaan ke <BACKEND_URL>/app/<path> dilayani dari assets/web/<path> di dalam APK.
    private fun asetLokal(uri: Uri): WebResourceResponse? {
        val dasar = Uri.parse(BACKEND_URL)
        if (uri.scheme != dasar.scheme || uri.host != dasar.host || uri.port != dasar.port) return null
        val awalan = dasar.path.orEmpty().trimEnd('/') + "/app/"
        val path = uri.path ?: return null
        if (path != awalan.trimEnd('/') && !path.startsWith(awalan)) return null
        var rel = path.removePrefix(awalan.trimEnd('/')).trimStart('/')
        if (rel.isEmpty()) rel = "index.html"
        if (rel.contains("..")) return null
        val mime = when (rel.substringAfterLast('.', "").lowercase()) {
            "html" -> "text/html"
            "css" -> "text/css"
            "js" -> "application/javascript"
            "json" -> "application/json"
            "woff2" -> "font/woff2"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "svg" -> "image/svg+xml"
            else -> return null
        }
        return try {
            val isi = assets.open("web/$rel")
            val sandi = if (mime.startsWith("text/") || mime.endsWith("javascript") || mime.endsWith("json") || mime.endsWith("xml")) "utf-8" else null
            WebResourceResponse(mime, sandi, 200, "OK", mapOf("Access-Control-Allow-Origin" to "*"), isi)
        } catch (e: IOException) {
            null
        }
    }

    // Dipanggil dari JavaScript (window.Android.simpanBerkas) untuk menyimpan hasil unduhan ke folder Download
    inner class JembatanAndroid {
        @JavascriptInterface
        fun simpanBerkas(base64: String, nama: String, mime: String) {
            val aman = nama.replace(Regex("[^A-Za-z0-9._ -]"), "_").ifBlank { "berkas" }
            val pesan = try {
                val data = Base64.decode(base64, Base64.DEFAULT)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    val nilai = ContentValues().apply {
                        put(MediaStore.Downloads.DISPLAY_NAME, aman)
                        put(MediaStore.Downloads.MIME_TYPE, mime)
                        put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                    }
                    val tujuan = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, nilai)
                        ?: throw IOException("Tidak bisa membuat berkas")
                    contentResolver.openOutputStream(tujuan)!!.use { it.write(data) }
                    "Tersimpan di folder Download: $aman"
                } else {
                    val folder = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
                    File(folder, aman).writeBytes(data)
                    "Tersimpan: ${folder.absolutePath}/$aman"
                }
            } catch (e: Exception) {
                "Gagal menyimpan berkas"
            }
            runOnUiThread { Toast.makeText(this@MainActivity, pesan, Toast.LENGTH_LONG).show() }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        if (requestCode == REQ_BERKAS) {
            pilihBerkasCb?.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data))
            pilihBerkasCb = null
            return
        }
        @Suppress("DEPRECATION")
        super.onActivityResult(requestCode, resultCode, data)
    }

    private fun hasPerm(permission: String): Boolean =
        checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED

    private fun requestPerms() {
        requestPermissions(
            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.CAMERA),
            REQ_PERMS
        )
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode != REQ_PERMS) return

        val gps = hasPerm(Manifest.permission.ACCESS_FINE_LOCATION)
        val cam = hasPerm(Manifest.permission.CAMERA)

        pendingGeoCb?.invoke(pendingGeoOrigin, gps, false)
        pendingGeoCb = null
        pendingGeoOrigin = null

        pendingWebReq?.let { req ->
            if (cam) req.grant(req.resources) else req.deny()
        }
        pendingWebReq = null
    }

    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    companion object {
        private const val BACKEND_URL = BuildConfig.BACKEND_URL
        private const val REQ_PERMS = 100
        private const val REQ_BERKAS = 101
    }
}
