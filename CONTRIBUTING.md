# Đóng góp cho Loupe

1. Fork repo, tạo nhánh riêng từ `master`.
2. Sửa, rồi chạy `npm run typecheck` và `npm test`.
3. Mở pull request vào `master`. Hai bước kiểm tra `test` và `exe` phải xanh, và chủ repo phải duyệt thì mới merge được. Đẩy thêm commit sau khi đã duyệt thì cần duyệt lại.

Mỗi pull request chỉ làm một việc, và ghi một dòng dưới `## Chưa phát hành` trong `CHANGELOG.md` nếu người chơi thấy khác. Số phiên bản do chủ repo tăng. Tính năng lớn thì mở issue hỏi trước để khỏi làm phí công.

## Chạy khi phát triển

```shell
npm ci
npm run preview-ui   # giao diện trong trình duyệt, dữ liệu giả, không cần game
npm start            # app thật
npm run build        # ra release/Loupe/Loupe.exe
```

## Vài điều cần giữ

- Không sửa tay `engine/` và `public/data/`: hai thư mục này chép từ Exiled Exchange 2 bằng `npm run sync-engine`. Chỗ cần khác thì sửa trong `src/shims/`.
- Người dùng bấm `Loupe.bat` là máy họ tự lấy `master` về build và chạy. Vì vậy thay đổi ở `package.json`, `package-lock.json`, `tools/`, `Loupe.bat` và `.github/` được xem rất kỹ. Thêm thư viện mới thì nói rõ vì sao cần.
- Đừng tăng số lần gọi trang trade hoặc poe.ninja.
- Chữ trong giao diện nằm ở `src/i18n.ts`, thêm cả tiếng Việt lẫn tiếng Anh.
- Màu mới phải qua được `tests/a11y.test.ts`. Nút mới phải bấm được bằng bàn phím.
