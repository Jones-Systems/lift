Pod::Spec.new do |s|
  s.name = 'FormMovementVision'
  s.version = '0.1.0'
  s.summary = 'Form on-device movement analysis'
  s.description = 'Post-clip and live camera body pose, barbell plate tracking and rep kinematics with Apple Vision. Frames stay on the device.'
  s.license = { :type => 'Proprietary' }
  s.author = 'Jones Systems'
  s.homepage = 'https://github.com/Jones-Systems/lift'
  s.source = { :git => 'https://github.com/Jones-Systems/lift.git' }
  s.platform = :ios, '16.4'
  s.swift_version = '5.9'
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'AVFoundation', 'Vision', 'CoreImage', 'CoreVideo', 'CoreMedia', 'CoreMotion', 'QuartzCore', 'UIKit', 'PhotosUI', 'ImageIO', 'UniformTypeIdentifiers'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.swift'
end
