Pod::Spec.new do |s|
  s.name = 'BackupKeyDerivation'
  s.version = '1.0.0'
  s.summary = 'Native key derivation for Trust Ease encrypted backups'
  s.homepage = 'https://github.com/buddydeus/trust-ease'
  s.author = 'Trust Ease'
  s.license = { :type => 'Proprietary' }
  s.source = { :git => 'https://github.com/buddydeus/trust-ease.git' }
  s.platform = :ios, '15.1'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.source_files = '*.swift'
end
