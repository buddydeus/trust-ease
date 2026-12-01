import Foundation

// Independent PBKDF2-HMAC-SHA256 vector with whitespace, NUL and a supplementary character.
let password = Data(" 安心\0🔐 ".utf8)
let salt = Data(0..<16)
let expected = "6fb8a9d7ca76b739f5f731577920fc9c5c63cc9bde4d0dd8b541f3b331ca42a0"
let start = DispatchTime.now().uptimeNanoseconds
let actual = try BackupKeyDerivation.deriveKey(passwordUtf8: password, salt: salt)
let elapsed = (DispatchTime.now().uptimeNanoseconds - start) / 1_000_000
precondition(actual.map { String(format: "%02x", $0) }.joined() == expected)

for (invalidPassword, invalidSalt) in [(Data(), salt), (password, Data(salt.dropLast())), (password, salt + Data([0]))] {
  do {
    _ = try BackupKeyDerivation.deriveKey(passwordUtf8: invalidPassword, salt: invalidSalt)
    fatalError("Expected invalid input rejection")
  } catch BackupKeyDerivationError.invalidInput {
    continue
  }
}
print("CommonCrypto known-answer vector and invalid input tests passed; 600000 rounds in \(elapsed) ms")
