# Source and asset notices

The copied native app retains its [upstream MIT notice](apps/form/UPSTREAM-LICENSE).
Native font files retain adjacent OFL license files and their
[manifest](apps/form/assets/fonts/manifest.json). Website font files retain their
adjacent OFL notices in `apps/form-website/public/`.

The body in `apps/form/assets/figure/` is the realistic male base mesh by Dan
Ulrich from Blender Studio's
[Human Base Meshes 1.4.1](https://download.blender.org/demo/asset-bundles/human-base-meshes/),
released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
Form remeshed it, made its two sides equal, clothed it and added a movable
skeleton.

The muscle names, borders and fibre directions on that body are adapted from
[BodyParts3D 4.0](https://lifesciencedb.jp/bp3d/): BodyParts3D, © The Database
Center for Life Science licensed under
[CC Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
Form fused its parts into one surface, laid that over the body above and moved
borders to the body's own creases. The latissimus dorsi, rectus abdominis and
some other borders are Form-authored and are not part of BodyParts3D. Any screen that shows the model must show the credit stored in
`anatomy.json` and `figure.json`.

The sign-in buttons in `apps/form/src/sign-in` use the Apple, Google and Facebook logos. They belong to Apple Inc.,
Google LLC and Meta Platforms, Inc., and are here only to show where each sign-in goes. Their sources are listed in
`apps/form/src/sign-in/README.md`. The button lettering is Google Sans, under the SIL Open Font License kept beside it.

Generated icons retain the [Lucide and Feather notices](design/form-onboarding/v1/assets/icons/LUCIDE-LICENSE.txt).
Dependency licenses remain with their respective packages. Existing licenses
apply to their covered portions; this snapshot adds no project-wide license.

Private research/source packets, third-party reference screenshots and business
records are not included. Public source availability does not establish clinical
validation or completion of the product's intended features.
