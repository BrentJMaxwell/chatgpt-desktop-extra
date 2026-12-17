pkgname=chatgpt-desktop-extra
pkgver=0.2.0
pkgrel=2
url='https://build.maxwell.cloud/brent/chatgpt-desktop-extra'
license=('MIT' 'Apache-2.0')
pkgdesc='Animated themes, search and model favourites for the official ChatGPT Linux desktop'
arch=('x86_64')
depends=('chatgpt-bin' 'asar' 'python' 'coreutils' 'libnotify')
options=('!debug')

# Local build. Package only our launcher and UI sources, never the upstream app.
package() {
    local app="$pkgdir/usr/lib/$pkgname"
    install -Dm755 "$startdir/extra.py" "$app/extra.py"
    install -Dm644 -t "$app/ui" "$startdir"/ui/{models.js,desktop-extra.js,desktop-extra.css,extra-scenes.js,extra-library.js}
    local notices="$pkgdir/usr/share/licenses/$pkgname"
    install -Dm644 -t "$notices" "$startdir"/{LICENSE,THIRD_PARTY.md}
    install -Dm644 -t "$notices/licenses" "$startdir"/licenses/{Apache-2.0,Claude-Desktop-Extra}.txt
    install -Dm644 -t "$pkgdir/usr/share/applications" "$startdir"/chatgpt-desktop-extra{,-sandbox}.desktop
    install -d "$pkgdir/usr/bin"
    ln -s "../lib/$pkgname/extra.py" "$pkgdir/usr/bin/$pkgname"
}
