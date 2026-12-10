// AppDelegate.swift receives this research-only class after cap add ios.
// The default Capacitor WebView configuration is not changed.
final class DuneProbeViewController: CAPBridgeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.configuration.userContentController.add(self, name: "duneProbe")
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.name == "duneProbe", message.frameInfo.isMainFrame,
              let body = message.body as? [String: Any],
              JSONSerialization.isValidJSONObject(body),
              let directory = FileManager.default.urls(for: .documentDirectory,
                                                         in: .userDomainMask).first else { return }
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            let data = try JSONSerialization.data(withJSONObject: body, options: [.prettyPrinted, .sortedKeys])
            try data.write(to: directory.appendingPathComponent("dune-q0-report.json"), options: .atomic)
        } catch {
            NSLog("Dune Q0 report write failed: %@", String(describing: error))
        }
    }
}
