set -e
rm -rf .strada dist && mkdir .strada
curl -sfL https://codeload.github.com/Leonxlnx/Strada/tar.gz/49c6e860c5370dbeac152e8b1a59f57cb88c219a | tar xz -C .strada --strip-components=1
cp -r overlay/. .strada/
cd .strada && npm ci && npx vite build --base=./ && mv dist ../dist
