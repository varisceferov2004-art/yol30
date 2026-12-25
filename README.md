# Yol 30

Azərbaycan sürücülük vəsiqəsinin nəzəri imtahanına 30 günlük hazırlıq. Azərbaycan, türk, rus və ingilis dillərində.
Android, iOS və kompüterdə işləyir, tətbiq kimi quraşdırılır, internetsiz açılır. Qeydiyyat, reklam və izləmə yoxdur.

- 30 dayanacaqlı yol: hər gün təxminən 10 dəqiqə
- "Kim birinci keçir?": üstünlük qaydalarını hesablayan sonsuz yolayrıcı oyunu
- 147 nişan və nişanlama xətti, 121 qayda
- Unudulmağa yaxın mövzuları özü geri gətirən təkrar sistemi
- İmtahan rejimi: 10 sual, 15 dəqiqə, keçid 9/10

Suallar "Yol hərəkəti haqqında" AR Qanunu əsasında müstəqil yazılıb, rəsmi DYP sual bazası deyil. Qanunun son mətni: e-qanun.az.

## İşə salmaq

Quraşdırma və yığma addımı yoxdur, sadə statik fayllardır.

    python -m http.server 8130
    node test.mjs

GitHub Pages: Settings → Pages → Deploy from a branch → `main` / root.

## Fayllar

| Fayl | Nə var |
|---|---|
| `content.js` | qaydalar, suallar, 30 gün |
| `signs.js` | nişan rəsmləri və adları |
| `engine.js` | yolayrıcı üstünlük məntiqi |
| `art.js` | səhnə rəsmləri |
| `i18n.js` | interfeys mətnləri |
| `app.js` | ekranlar, təkrar sistemi, imtahan |
