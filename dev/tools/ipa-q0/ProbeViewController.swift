// AppDelegate.swift receives this research-only class after cap add ios.
// SceneDelegate explicitly installs it. The default Capacitor WebView
// configuration and the original capability gate are not changed.
final class DuneProbeViewController: CAPBridgeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        guard let controller = webView?.configuration.userContentController else {
            recordPhase("native-webview-missing")
            return
        }
        controller.add(self, name: "duneProbe")
        controller.add(self, name: "duneProbePhase")
        recordPhase("native-handlers-installed")
    }

    private func writeJSON(_ body: [String: Any], to filename: String) {
        guard JSONSerialization.isValidJSONObject(body),
              let directory = FileManager.default.urls(for: .documentDirectory,
                                                         in: .userDomainMask).first else {
            NSLog("Dune Q0 invalid report or missing Documents directory")
            return
        }
        do {
            try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
            let data = try JSONSerialization.data(withJSONObject: body, options: [.prettyPrinted, .sortedKeys])
            try data.write(to: directory.appendingPathComponent(filename), options: .atomic)
        } catch {
            NSLog("Dune Q0 report write failed: %@", String(describing: error))
        }
    }

    private func recordPhase(_ phase: String) {
        NSLog("Dune Q0 phase: %@", phase)
        writeJSON(["phase": phase, "controller": "DuneProbeViewController",
                   "pid": Int(ProcessInfo.processInfo.processIdentifier)],
                  to: "dune-q0-stage.json")
    }

    func userContentController(_ userContentController: WKUserContentController,
                               didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame,
              let body = message.body as? [String: Any] else { return }
        if message.name == "duneProbePhase", let phase = body["phase"] as? String {
            recordPhase(phase)
        } else if message.name == "duneProbe" {
            // Diagnostics cannot populate the final report or mark any test passed.
            writeJSON(body, to: "dune-q0-report.json")
            recordPhase("native-report-received")
        }
    }
}
