#!/bin/sh
set -eu
cd "$(dirname "$0")/../app"
PUBLIC_MYSAMPLE_DEMO=true node_modules/.bin/astro build --config astro.demo.mjs
cp ../docs/examples/logo.svg dist-demo/
sed -i 's|url(/fonts/|url(/MySample/fonts/|g' dist-demo/_astro/*.css
touch dist-demo/.nojekyll
