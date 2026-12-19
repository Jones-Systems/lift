Pod::Spec.new do |s|
  s.name = 'FormPhotoCapture'
  s.version = '0.1.0'
  s.summary = 'Form Body Scan in-memory photo capture and on-device Vision'
  s.description = 'Opaque in-memory photo leases, device leveling provenance and on-device Vision landmarks. Writes no photo to disk.'
  s.license = { :type => 'Proprietary' }
  s.author = 'Jones Systems'
  s.homepage = 'https://github.com/Jones-Systems/Form'
  s.source = { :git => 'https://github.com/Jones-Systems/Form.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFoundation', 'UIKit', 'ImageIO', 'CoreImage', 'CoreVideo', 'CoreMotion', 'Vision'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
