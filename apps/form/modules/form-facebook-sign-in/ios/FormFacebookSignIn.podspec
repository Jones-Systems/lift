require 'json'

properties = File.join(Pod::Config.instance.installation_root.to_s, 'Podfile.properties.json')
enabled = File.file?(properties) && JSON.parse(File.read(properties))['form.facebookSignIn'] == 'true'

Pod::Spec.new do |s|
  s.name = 'FormFacebookSignIn'
  s.version = '0.1.0'
  s.summary = 'Optional Facebook Limited Login for Form'
  s.license = { :type => 'Proprietary' }
  s.author = 'Jones Systems'
  s.homepage = 'https://github.com/Jones-Systems/lift'
  s.source = { :git => 'https://github.com/Jones-Systems/lift.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.frameworks = 'UIKit'
  s.source_files = '**/*.swift'
  s.dependency 'ExpoModulesCore'

  settings = { 'DEFINES_MODULE' => 'YES' }
  if enabled
    sdk = JSON.parse(File.read(File.join(__dir__, '..', 'package.json'))).fetch('swiftPackage')
    spm_dependency(s, url: sdk.fetch('url'), products: sdk.fetch('products'),
                   requirement: { kind: 'exactVersion', version: sdk.fetch('version') })
    settings['SWIFT_ACTIVE_COMPILATION_CONDITIONS'] = '$(inherited) FORM_FACEBOOK_SIGN_IN'
  end
  s.pod_target_xcconfig = settings
end
