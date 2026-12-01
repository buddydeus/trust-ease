import CommonCrypto
import Foundation

enum BackupKeyDerivationError: Error {
  case invalidInput
  case derivationFailed
}

enum BackupKeyDerivation {
  static func deriveKey(passwordUtf8: Data, salt: Data) throws -> Data {
    guard !passwordUtf8.isEmpty, salt.count == 16 else {
      throw BackupKeyDerivationError.invalidInput
    }

    let keySize = 32
    var key = Data(count: keySize)
    let status = key.withUnsafeMutableBytes { keyBuffer in
      passwordUtf8.withUnsafeBytes { passwordBuffer in
        salt.withUnsafeBytes { saltBuffer in
          CCKeyDerivationPBKDF(
            CCPBKDFAlgorithm(kCCPBKDF2),
            passwordBuffer.bindMemory(to: CChar.self).baseAddress, passwordUtf8.count,
            saltBuffer.bindMemory(to: UInt8.self).baseAddress, salt.count,
            CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256), 600_000,
            keyBuffer.bindMemory(to: UInt8.self).baseAddress, keySize
          )
        }
      }
    }
    guard status == kCCSuccess else {
      key.resetBytes(in: 0..<keySize)
      throw BackupKeyDerivationError.derivationFailed
    }
    return key
  }
}
