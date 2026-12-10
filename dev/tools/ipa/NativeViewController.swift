// The generated SceneDelegate installs this controller exactly once.
// No replacement writer, save bridge or relaxed WebView security.
class DuneNativeViewController: CAPBridgeViewController {
    override var prefersStatusBarHidden: Bool { true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { .landscape }
    func duneSuspend() {
        webView?.evaluateJavaScript("window.duneNativeSuspend?.()") { _, error in
            if let error = error { NSLog("Dune suspend JS: %@", error.localizedDescription) }
        }
    }
    func duneResume() {
        webView?.evaluateJavaScript("window.duneNativeResume?.()") { _, error in
            if let error = error { NSLog("Dune resume JS: %@", error.localizedDescription) }
        }
    }
}
