package expo.modules.backupkeyderivation

import java.nio.ByteBuffer
import javax.crypto.Mac
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import javax.crypto.spec.SecretKeySpec

private const val ITERATIONS = 600_000
private const val KEY_BYTES = 32

internal fun deriveBackupKey(passwordUtf8: ByteArray, salt: ByteArray, apiLevel: Int): ByteArray {
  try {
    require(passwordUtf8.isNotEmpty()) { "passphrase-required" }
    require(salt.size == 16) { "invalid-salt" }
    return if (apiLevel >= 26) deriveWithKeyFactory(passwordUtf8, salt)
    else deriveWithPlatformMac(passwordUtf8, salt)
  } finally {
    passwordUtf8.fill(0)
  }
}

private fun deriveWithKeyFactory(passwordUtf8: ByteArray, salt: ByteArray): ByteArray {
  val decoded = Charsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(passwordUtf8))
  val password = CharArray(decoded.remaining())
  try {
    decoded.get(password)
    val spec = PBEKeySpec(password, salt, ITERATIONS, KEY_BYTES * 8)
    try {
      return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded
    } finally {
      spec.clearPassword()
    }
  } finally {
    password.fill('\u0000')
    decoded.clear()
    while (decoded.hasRemaining()) decoded.put('\u0000')
  }
}

// Android 24/25 provide HmacSHA256 but lack the PBKDF2WithHmacSHA256 factory.
// RFC 8018 section 5.2 requires exactly one block for a 32-byte SHA-256 result.
private fun deriveWithPlatformMac(passwordUtf8: ByteArray, salt: ByteArray): ByteArray {
  val mac = Mac.getInstance("HmacSHA256")
  mac.init(SecretKeySpec(passwordUtf8, "HmacSHA256"))
  mac.update(salt)
  val u = mac.doFinal(byteArrayOf(0, 0, 0, 1))
  val key = u.copyOf()
  try {
    repeat(ITERATIONS - 1) {
      mac.update(u)
      mac.doFinal(u, 0)
      for (i in key.indices) key[i] = (key[i].toInt() xor u[i].toInt()).toByte()
    }
    return key
  } finally {
    u.fill(0)
  }
}
