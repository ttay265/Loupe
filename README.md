# Loupe

Overlay check giá cho Path of Exile 2. Rê chuột vào món đồ, bấm `Ctrl + D`, xem nên treo bao nhiêu.

Phần đọc item, dữ liệu mod và cách tạo câu tìm lấy từ [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) (MIT). Giao diện, cách ước tính giá và phần overlay là viết mới.

## Chạy

Tải repo về bằng `git clone https://github.com/ttay265/Loupe.git`, rồi bấm đúp `Loupe.bat`. File này lấy code mới (nếu có), build lại `release/Loupe/Loupe.exe` khi code thay đổi, rồi mở app. Lần đầu mất vài phút để tải thư viện, các lần sau chỉ vài giây. Tự sửa code rồi bấm lại cũng được: nó nhận ra và build lại.

Cần [Git](https://git-scm.com/download/win) và [Node.js](https://nodejs.org) 22.12 trở lên. Build lỗi thì xem `release/build.log`.

1. Tắt Exiled Exchange 2, vì hai bên dùng chung phím tắt mặc định.
2. Để game ở chế độ **Windowed Fullscreen** và ngôn ngữ **English**.
3. Mở Loupe trước hay sau game đều được. Khi bám được vào game, Loupe hiện dòng "đã sẵn sàng".

Lần chạy đầu, Loupe đọc league, phím tắt và tên tài khoản từ config của Exiled Exchange 2 nếu có. Nó chỉ đọc, không sửa.

| Phím | Việc |
| --- | --- |
| `Ctrl + D` | Xem nhanh. Rời chuột là đóng; giữ `Ctrl` rồi đưa chuột vào panel để chỉnh |
| `Ctrl + Alt + D` | Mở và giữ panel |
| `Shift + Space` | Mở lại món vừa check, danh sách đã check, sổ tay map, cài đặt |
| `F5` | Về hideout (gửi `/hideout`), đổi hoặc bỏ phím trong cài đặt |
| `Esc` hoặc bấm ra ngoài | Trả chuột về game |

Chữ nhỏ hay to quá thì kéo **Cỡ chữ** trong cài đặt (tới 160%); **Cỡ panel** phóng cả khung. Panel cũng tự lớn theo chiều cao màn hình.

Có bảy màu nền trong cài đặt, gồm một bộ **Tương phản cao**. "Than ấm" và "Đọc khuya" ít ánh xanh nhất, hợp khi chơi đêm. Muốn thêm theme: chép một khối trong `src/themes.css`, đổi tên, rồi khai báo ở `THEMES` (`shared/bridge.ts`) và `src/i18n.ts`.

### Font

Trong cài đặt có 22 font kiểu game, chia theo dark fantasy, fantasy cổ điển, sci-fi, pixel và dễ đọc. Mặc định font chỉ đổi tên món, con số và tiêu đề; muốn đổi hết thì bật "Dùng font này cho cả chữ nhỏ". Font nào không có dấu tiếng Việt thì nhãn tiếng Việt mượn một font cùng chất.

Muốn dùng font riêng: bấm "Mở thư mục font" rồi bỏ file `.ttf` hoặc `.otf` vào.

Diablo 2 dùng **Exocet**, một font bán của Emigre, nên repo không kèm. Mục "Diablo 2" tự dùng Exocet nếu máy đã cài hoặc có file tên chứa "Exocet" trong thư mục font, không thì dùng Almendra SC.

### Dùng bằng bàn phím và trình đọc màn hình

Mở panel bằng phím giữ (`Ctrl + Alt + D`) hoặc `Shift + Space`, rồi dùng `Tab`. Trong một nhóm nút, tab hay danh sách giá thì đi bằng phím mũi tên; dừng ở một món đang bán là hiện chi tiết món đó. Kết quả giá được đọc lên một lần khi tìm xong. "Giảm chuyển động" trong cài đặt bỏ mọi hiệu ứng, kể cả khi Windows không tắt.

## Ba kiểu check

- **Theo mod** (rare, magic): chọn sẵn tối đa 5 mod đáng tiền dựa vào loại mod và tier. Kéo thanh roll hoặc lăn chuột trên ô số để đổi mức tối thiểu.
- **Base craft** (đồ trắng, magic, rare còn craft được): tìm đúng base, ilvl, quality trên 20%, implicit và mod fractured. Bỏ qua các mod sẽ bị craft đè.
- **Unique**: tìm theo tên. Chỉ siết theo roll khi roll nằm trong 25% cao nhất.

Gem, waystone, tablet cũng tra được, với giao diện đơn giản hơn.

### Hàng trên Currency Exchange

Currency, essence, rune, soul core, idol, omen, catalyst, fragment, uncut gem, lineage support gem và những món khác bán trên Currency Exchange trong game gần như không ai treo trên web trade. Với các món này, con số chính là giá Currency Exchange lấy từ poe.ninja (cập nhật tối đa 1 lần/giờ), kèm lượng đã đổi, mức tăng giảm trong 7 ngày và cảnh báo khi ít người đổi (dưới 20 cái).

Loupe không tự tìm trên web trade nữa, bấm **Tìm** nếu muốn xem ai đang treo. Khi poe.ninja không có giá, hoặc đã tắt poe.ninja trong cài đặt, Loupe tìm trên web trade như các món khác.

## Con số ước tính tính thế nào

Loupe lấy các listing rẻ nhất, gộp món trùng của cùng người bán, bỏ vài món đầu nếu rẻ hơn hẳn phần còn lại (hơn 1.8 lần), rồi đọc 12 người bán tiếp theo: mức nên treo là phân vị 35%, khoảng gợi ý là 10% tới 70%. Nếu giá nhảy vọt giữa chừng (hơn 2.5 lần) thì chỉ tính nhóm rẻ nhất và báo riêng mức kế tiếp. Khi bạn tự tìm key, rune, currency trên web trade, Loupe đối chiếu thêm với poe.ninja để biết nhóm nào là giá thật. Đây là giá người bán đòi, không phải giá đã bán được.

## Khi có lỗi

- **Màn hình nháy hoặc đen**: chuột phải biểu tượng Loupe ở khay hệ thống, tắt "Dùng GPU". Hoặc chạy `Loupe.exe --no-gpu`.
- **Bấm phím không có gì**: nếu game chạy bằng Run as administrator thì Loupe cũng phải chạy như vậy.
- **"Trang trade chặn yêu cầu"**: bấm Đăng nhập. Cửa sổ đó là trang pathofexile.com thật, Loupe chỉ dùng chung cookie.
- **Không đọc được đồ mới**: cập nhật dữ liệu như bên dưới.

## Chạy từ mã nguồn

Cần Node 22 trở lên.

```shell
npm install
npm run build        # ra release/Loupe/Loupe.exe, đúng code đang có trên máy
npm start            # chạy thẳng từ mã nguồn, không tạo exe
npm test
npm run preview-ui   # xem giao diện trong trình duyệt với dữ liệu giả
npm run package      # bộ cài và bản portable, khi muốn đưa cho người khác
```

Trong `preview-ui`, mở console và gọi `mock.check(textMónĐồ, giáEx)`.

### Cập nhật khi game có bản vá

```shell
npm run sync-engine  # lấy parser và dữ liệu mới nhất từ Exiled Exchange 2
npm test
```

Đừng sửa tay trong `engine/`, lệnh trên sẽ ghi đè. Mọi chỗ nối giữa engine và Loupe nằm ở `src/shims/`.

### Cấu trúc

| Thư mục | Nội dung |
| --- | --- |
| `engine/` | Parser, bộ lọc, trade query của EE2, giữ nguyên bản |
| `src/shims/` | Phần thay cho config, mạng, tỷ giá mà engine cần |
| `src/logic/` | Ước tính giá, chọn mod, chia tab, xếp dòng |
| `src/state/` | Món đang check, lịch sử, cài đặt |
| `src/ui/` | Giao diện Vue |
| `main/` | Cửa sổ overlay, phím tắt, clipboard, mạng |

## Đóng góp

Mở pull request vào `master`, xem [CONTRIBUTING.md](CONTRIBUTING.md). Chủ repo duyệt rồi mới merge.

## Nguồn dữ liệu và giấy phép

- `engine/` và `public/data/` lấy từ [Exiled Exchange 2](https://github.com/Kvan7/Exiled-Exchange-2) và Awakened PoE Trade, giấy phép MIT (`engine/LICENSE`). Loupe không phải bản chính thức của hai dự án đó, đừng báo lỗi của Loupe sang bên họ.
- Phần lớn code của Loupe do AI viết. Exiled Exchange 2 không nhận code AI (`AI_POLICY.md`), nên đừng gửi pull request phần này về đó.
- Các font đi kèm đều theo giấy phép OFL, xem `dist/ui/font-licenses.txt` sau khi build.
- Tỷ giá, giá Currency Exchange và giá unique lấy từ [poe.ninja](https://poe.ninja), tối đa 1 lần/giờ mỗi mục. poe.ninja yêu cầu app phát hành rộng phải lấy dữ liệu qua server riêng: ai muốn phát hành file exe thì dựng proxy, hoặc tắt "Lấy tỷ giá, giá Currency Exchange và giá unique từ poe.ninja" trong cài đặt.

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
