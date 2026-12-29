# The site's icon

`icon.svg` is the head of the cat of `../logo.svg` in a square `viewBox`. The shapes are the logo's own, without the body; only the line under the chin is added, where the logo has the neck.

`favicon.ico` (16 and 32 pixels) and `apple-touch-icon.png` (180 pixels, on white with a margin, because iOS fills transparency with black) are made from it by hand with ImageMagick 7 and committed, and so are `icon-192.png` and `icon-512.png` (transparent), the icons of the installed practice app. After a change of `icon.svg`, run in this folder:

```sh
magick -background none -density 600 icon.svg \( -clone 0 -resize 16x16 \) \( -clone 0 -resize 32x32 \) -delete 0 favicon.ico
magick -background white -density 600 icon.svg -resize 148x148 -gravity center -extent 180x180 -alpha remove -alpha off -strip apple-touch-icon.png
magick -background none -density 600 icon.svg -strip \( -clone 0 -resize 192x192 -write icon-192.png +delete \) -resize 512x512 icon-512.png
magick identify favicon.ico apple-touch-icon.png icon-192.png icon-512.png
```
