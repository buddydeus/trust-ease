package expo.modules.backupkeyderivation

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class BackupKeyDerivationTest {
  private val salt = ByteArray(16) { it.toByte() }

  @Test
  fun bothPlatformPathsMatchTheUtf8BackupVector() {
    // Generated independently by Node's crypto.pbkdf2Sync.
    val expected = "6fb8a9d7ca76b739f5f731577920fc9c5c63cc9bde4d0dd8b541f3b331ca42a0"
      .chunked(2).map { it.toInt(16).toByte() }.toByteArray()
    for (apiLevel in listOf(24, 25, 26, 36)) {
      val password = " 安心\u0000🔐 ".toByteArray(Charsets.UTF_8)
      assertArrayEquals(expected, deriveBackupKey(password, salt, apiLevel))
      assertArrayEquals(ByteArray(password.size), password)
    }
  }

  @Test
  fun invalidInputsAreRejectedAndThePasswordIsCleared() {
    for (apiLevel in listOf(24, 26)) {
      val password = byteArrayOf(1, 2)
      assertThrows(IllegalArgumentException::class.java) {
        deriveBackupKey(password, ByteArray(15), apiLevel)
      }
      assertArrayEquals(ByteArray(password.size), password)
      assertThrows(IllegalArgumentException::class.java) {
        deriveBackupKey(byteArrayOf(), salt, apiLevel)
      }
    }
  }
}
