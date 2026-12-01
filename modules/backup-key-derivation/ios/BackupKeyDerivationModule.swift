import ExpoModulesCore
import Foundation

public final class BackupKeyDerivationModule: Module {
  private let derivationQueue = DispatchQueue(
    label: "com.buddydeus.trustease.backup-key-derivation",
    qos: .userInitiated
  )

  public func definition() -> ModuleDefinition {
    Name("BackupKeyDerivation")

    AsyncFunction("deriveKey") { (passwordUtf8: Data, salt: Data) -> Data in
      try BackupKeyDerivation.deriveKey(passwordUtf8: passwordUtf8, salt: salt)
    }.runOnQueue(derivationQueue)
  }
}
