# Third-party materials / 第三方素材

The MIT License covers this project's original code. It does not grant rights
to third-party trademarks, official train/service logos, or other materials
owned by railway operators or other rights holders.

本仓库的 MIT 许可适用于原创代码，不包含铁路运营商及其他权利人的名称、商标和官方图案。来源链接用于出处说明，不等同于取得许可，也不代表运营商认可本项目。

- `dist/assets/hinotori-official.jpg`：近铁 Hinotori 官方图案；原始资料链接见 `dist/special-services.js`、`SPECIAL-DISPLAYS.md` 与 `dist/sources.html`。
- `dist/assets/special/green-car.png`、`u-seat.png`：JR 北海道官网所载图案。
- `dist/assets/special/granclass.png`：JR 东日本 GranClass 图案的 Wikimedia Commons 副本；页面与原始地址见来源清单。
- `dist/assets/special/privace.svg`：阪急 PRiVACE 官方图案。
- `dist/assets/special/shimakaze.png`、`aoniyoshi.png`、`blue-symphony.png`：近铁各服务官方图案。
- `dist/assets/special/premiumcar.png`：京阪 PREMIUM CAR 官方图案。

原址、页面、文件大小、是否修改及 SHA-256 清单：[`dist/assets/special/sources.json`](dist/assets/special/sources.json)。来源和权利信息以各原始页面为准；使用第三方素材时应独立核对适用条件。

时刻、停站和座席资料来自运营商公开资料，逐项出处与适用日期见 `dist/timetable-data.js`、`TIMETABLES.md`、`SCROLL-RESEARCH.md` 与 `SPECIAL-DISPLAYS.md`。仓库不含研究阶段下载的完整官方 PDF 或 HTML 原件。


## N-scale product references · V9

Manufacturer names, product numbers and model identities are referenced for identification. Product titles and facts are attributed through links in `data/nscale-products.json` and the in-app directory. KATO, TOMIX, MICRO ACE, Popondetta, GREENMAX, MODEMO, TOMYTEC and ONE MILE names and marks belong to their respective owners. Product photographs and extended manufacturer descriptions are not bundled. The source-code MIT license does not grant rights to third-party marks or referenced material.


## Map geometry

The simplified prefecture boundaries in `dist/japan-geo.js` are derived from [Natural Earth, Admin 1, 1:10m](https://www.naturalearthdata.com/) (public domain).

The linework, selected station coordinates and railway reference layer in `dist/rail-geometry.js` are adapted from [国土交通省 国土数値情報（鉄道データ）2024年度, N02-24](https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2024.html) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes include joining rail sections between selected stations, simplifying geometry, adding labels and arranging representative routes and branches. The diagrammatic spacing, historical train associations and model routes are editorial illustrations, not official stopping patterns or live railway data.
