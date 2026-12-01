import Capacitor
import GameKit
import UIKit

/// Game Center for the web layer: sign the player in, then report the
/// achievements and best scores the game already tracks (src/native/gameCenter.ts).
/// Every call is safe to repeat. GameKit keeps the best score per leaderboard
/// and ignores an achievement that is already complete.
@objc(GameCenterPlugin)
public class GameCenterPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GameCenterPlugin"
    public let jsName = "GameCenter"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "reportAchievements", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "submitScores", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showDashboard", returnType: CAPPluginReturnPromise),
    ]

    /// GameKit calls the handler again whenever the sign-in state changes, so
    /// only the first answer settles the promise.
    @objc func authenticate(_ call: CAPPluginCall) {
        var settled = false
        let settle = { (authenticated: Bool) in
            guard !settled else { return }
            settled = true
            call.resolve(["authenticated": authenticated])
        }
        DispatchQueue.main.async {
            GKLocalPlayer.local.authenticateHandler = { [weak self] viewController, error in
                if let viewController {
                    // The sign-in sheet; GameKit calls back once it closes.
                    self?.bridge?.viewController?.present(viewController, animated: true)
                    return
                }
                if let error {
                    CAPLog.print("Game Center unavailable: \(error.localizedDescription)")
                }
                settle(GKLocalPlayer.local.isAuthenticated)
            }
        }
    }

    @objc func reportAchievements(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else { return call.resolve() }
        let ids = call.getArray("ids", String.self) ?? []
        guard !ids.isEmpty else { return call.resolve() }
        let achievements = ids.map { id -> GKAchievement in
            let achievement = GKAchievement(identifier: id)
            achievement.percentComplete = 100
            achievement.showsCompletionBanner = call.getBool("banner") ?? true
            return achievement
        }
        GKAchievement.report(achievements) { error in
            if let error { return call.reject(error.localizedDescription) }
            call.resolve()
        }
    }

    @objc func submitScores(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else { return call.resolve() }
        let scores = call.getArray("scores", JSObject.self) ?? []
        let group = DispatchGroup()
        var failure: Error?
        for score in scores {
            guard let id = score["leaderboardId"] as? String,
                  let value = (score["value"] as? NSNumber)?.intValue, value > 0 else { continue }
            group.enter()
            GKLeaderboard.submitScore(value, context: 0, player: GKLocalPlayer.local,
                                      leaderboardIDs: [id]) { error in
                if let error { failure = error }
                group.leave()
            }
        }
        group.notify(queue: .main) {
            if let failure { return call.reject(failure.localizedDescription) }
            call.resolve()
        }
    }

    @objc func showDashboard(_ call: CAPPluginCall) {
        guard GKLocalPlayer.local.isAuthenticated else { return call.resolve(["shown": false]) }
        DispatchQueue.main.async { [weak self] in
            let dashboard = GKGameCenterViewController(state: .dashboard)
            dashboard.gameCenterDelegate = self
            self?.bridge?.viewController?.present(dashboard, animated: true)
            call.resolve(["shown": true])
        }
    }
}

extension GameCenterPlugin: GKGameCenterControllerDelegate {
    public func gameCenterViewControllerDidFinish(_ gameCenterViewController: GKGameCenterViewController) {
        gameCenterViewController.dismiss(animated: true)
    }
}
