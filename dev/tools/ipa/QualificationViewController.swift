// Only appended for a synthetic simulator candidate; never a player build.
final class DuneQualificationViewController: DuneNativeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        webView?.configuration.userContentController.add(self, name: "duneQualification")
        write(["stage":"native-handler-installed","pid":Int(ProcessInfo.processInfo.processIdentifier)],
              filename:"stage.json")
    }
    private func write(_ body:[String:Any], filename:String) {
        guard JSONSerialization.isValidJSONObject(body),
              let folder = FileManager.default.urls(for:.documentDirectory,in:.userDomainMask).first else { return }
        do {
            try FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
            try JSONSerialization.data(withJSONObject:body,options:[.sortedKeys,.prettyPrinted])
                .write(to:folder.appendingPathComponent(filename),options:.atomic)
        } catch { NSLog("Dune IPA qualification report error: %@",String(describing:error)) }
    }
    func userContentController(_ userContentController:WKUserContentController,didReceive message:WKScriptMessage) {
        guard message.name == "duneQualification", message.frameInfo.isMainFrame,
              let body = message.body as? [String:Any] else { return }
        if body["stage"] != nil {
            write(body,filename:"stage.json")
        } else if let phase = body["phase"] as? String, ["first","restart","resume"].contains(phase) {
            write(body,filename:"report-" + phase + ".json")
        }
    }
}
