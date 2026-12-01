import Capacitor
import UIKit
#if APP_CLIP
import StoreKit
#endif

/// The Capacitor bridge plus the plugins that live in the app target rather
/// than in a package, which Capacitor cannot find on its own. The App Clip
/// builds this file too: it tags its user agent so the web layer knows it is
/// the clip (src/native/appClip.ts) and offers the full game instead of
/// Game Center, which App Clips cannot use.
class TenshoBridgeViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        #if APP_CLIP
        bridge?.registerPluginInstance(AppClipPlugin())
        #else
        bridge?.registerPluginInstance(GameCenterPlugin())
        #endif
    }

    #if APP_CLIP
    override open func instanceDescriptor() -> InstanceDescriptor {
        let descriptor = super.instanceDescriptor()
        descriptor.appendedUserAgentString = [descriptor.appendedUserAgentString, "TenshoAppClip"]
            .compactMap { $0 }
            .joined(separator: " ")
        return descriptor
    }
    #endif
}

#if APP_CLIP
/// Shows the system banner that installs the full game.
@objc(AppClipPlugin)
public class AppClipPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppClipPlugin"
    public let jsName = "AppClip"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "showFullApp", returnType: CAPPluginReturnPromise),
    ]

    @objc func showFullApp(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let scene = self?.bridge?.viewController?.view.window?.windowScene else {
                return call.resolve(["shown": false])
            }
            let overlay = SKOverlay(configuration: SKOverlay.AppClipConfiguration(position: .bottom))
            overlay.present(in: scene)
            call.resolve(["shown": true])
        }
    }
}
#endif
