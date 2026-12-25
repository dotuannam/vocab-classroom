# Vocab Classroom (Windows, macOS & Android)

**Vocab Classroom** là phần mềm hỗ trợ giáo viên giảng dạy từ vựng tiếng Anh, tổ chức mini games tương tác và kiểm tra trắc nghiệm qua mã QR ngay trên lớp học, đồng bộ trực tiếp từ **Google Sheet có quyền xem (Viewer)**. Ứng dụng hoạt động từ cùng một mã nguồn trên **Windows (Electron Portable)**, **macOS (Electron `.dmg`/`.zip`)**, **Android (Capacitor APK)** và **Web (GitHub Pages)**.

---

## Mục lục
1. [Tính năng chính](#1-tính-năng-chính)
2. [Cấu trúc file Google Sheet từ vựng hợp lệ](#2-cấu-trúc-file-google-sheet-từ-vựng-hợp-lệ)
3. [Hướng dẫn cài đặt (Windows, macOS & Android)](#3-hướng-dẫn-cài-đặt-windows-macos--android)
4. [Hướng dẫn sử dụng (Giảng dạy, Mini Games & Kiểm tra QR)](#4-hướng-dẫn-sử-dụng-giảng-dạy-mini-games--kiểm-tra-qr)
5. [Hướng dẫn tự build từ mã nguồn (Dành cho lập trình viên)](#5-hướng-dẫn-tự-build-từ-mã-nguồn-dành-cho-lập-trình-viên)
6. [Xử lý sự cố thường gặp](#6-xử-lý-sự-cố-thường-gặp)

---

## 1. Tính năng chính

- **Kết nối & tự động cập nhật Google Sheet**: Dán trực tiếp link Google Sheet ở chế độ công khai (chỉ cần quyền Xem). Hỗ trợ chuyển tab trang tính, làm mới thủ công và tự động kiểm tra cập nhật định kỳ (`30 giây` / `1 phút` / `5 phút`).
- **Bốc từ giảng dạy (Word Picker)**:
  - **EN → Nghĩa Tiếng Việt**: Hiển thị từ tiếng Anh cỡ lớn, loại từ, phát âm chuẩn, link tra Cambridge; giữ ẩn nghĩa Tiếng Việt cho đến khi giáo viên bấm **Hiện đáp án**.
  - **Đồng / Gần nghĩa (Synonyms)**: Kết hợp dữ liệu cột `SYNONYMS` trong Sheet (nếu có) và tra cứu tự động miễn phí qua **Datamuse API** + **Free Dictionary API** (có lưu cache dùng lại nhanh). Hỗ trợ đảo chiều: *Hiện từ gốc → Hỏi đồng nghĩa* hoặc *Hiện đồng nghĩa → Đoán từ gốc*.
- **Chế độ Kiểm tra Từ vựng & Quét mã QR (Quiz Mode)**:
  - **Admin tạo đề linh hoạt**: Chọn tên bài thi, số lượng câu hỏi, thời gian làm bài (phút), phạm vi từ vựng, chế độ phân phối đề (*Cùng 1 bộ đề cả lớp* có tùy chọn xáo thứ tự hoặc *Ngẫu nhiên từng máy*) và tên tab lưu điểm.
  - **Học viên quét mã QR trên điện thoại**: Mở trang web thi trên GitHub Pages, nhập họ tên, làm bài trắc nghiệm **1 từ tiếng Anh kèm 4 lựa chọn Tiếng Việt** có đồng hồ đếm ngược.
  - **Đồng bộ điểm về Google Sheet chung**: Khi nộp bài (hoặc hết giờ), điểm số, tỷ lệ %, thời lượng làm bài và chi tiết đúng/sai được gửi tự động qua Google Apps Script về tab `Vocab_Quiz` (hoặc tab tùy chọn) trong Spreadsheet chung.
- **Chế độ Kiểm tra Ngữ pháp (3 Bảng chuẩn: Đại từ, Chủ động & Bị động Passive Voice)**:
  - Bật/tắt linh hoạt từng bảng và từng cột của bảng (*Đại từ chủ ngữ / Tân ngữ / TTSH / ĐTSH / Phản thân*; *Đơn / Tiếp diễn / Hoàn thành / Hoàn thành tiếp diễn* ở cả **Chủ động** & **Bị động**).
  - **Bảng trình chiếu & Che ô (Flash Grid)**: Che ngẫu nhiên `30% / 50% / 75% / 100%` ô và bấm từng ô để lật đáp án trên máy chiếu.
  - **Kiểm tra QR kết hợp cả 4 dạng câu hỏi**: Trắc nghiệm tọa độ & công thức, Điền câu ngữ cảnh, Ghép mảnh công thức (Chip Builder), và Điền bảng che ô — đổ điểm về tab `Grammar_Quiz` + hỗ trợ thông báo **"MỜI BẠN LÊN XÓA BẢNG"** cho học viên thấp % nhất lớp.
- **Mini Games lớp học**:
  - **Hangman** (Người treo cổ): Bàn phím A–Z cảm ứng + bàn phím vật lý, gợi ý loại từ / nghĩa Việt / mở 1 chữ cái.
  - **Charades** (Đoán từ qua hành động): Màn hình chờ che từ cho người diễn, đếm ngược `30s / 60s / 90s`, nút **Đúng (+1)** / **Bỏ qua**, tổng kết lượt.
  - **Hot Seat** (Ghế nóng trình chiếu): Chữ siêu lớn cho máy chiếu, tùy chọn hiện nghĩa Việt và gợi ý từ đồng nghĩa cho đồng đội mô tả, nút tạm ẩn màn hình, đếm ngược `60s / 90s / 120s`.
- **Bảng điểm & Âm thanh lớp học**: Quản lý 1–6 đội (đổi tên, `+1/-1`, theo dõi lượt), hiệu ứng âm thanh Web Audio API (có nút tắt/bật tiếng) và chế độ trình chiếu toàn màn hình.

---

## 2. Cấu trúc file Google Sheet từ vựng hợp lệ

### 2.1. Quyền chia sẻ bắt buộc (Google Sheet nguồn từ vựng)
Trước khi dán link vào phần mềm, mở file Google Sheet từ vựng của bạn và thiết lập:
1. Nhấn **Chia sẻ (Share)** ở góc trên bên phải.
2. Trong mục **Quyền truy cập chung (General access)**, đổi từ *Hạn chế* sang **Bất kỳ ai có đường liên kết (Anyone with the link)** với vai trò **Người xem (Viewer)**.
3. Sao chép đường dẫn (dạng `https://docs.google.com/spreadsheets/d/<ID>/edit...` hoặc có `#gid=...`).

### 2.2. Các cột dữ liệu được nhận diện tự động
Dòng đầu tiên có dữ liệu trong trang tính được dùng làm **dòng tiêu đề (header)** (không phân biệt chữ hoa/thường hay dấu tiếng Việt). Cấu trúc chuẩn khuyến nghị gồm:

| Cột | Tên tiêu đề được hỗ trợ | Bắt buộc? | Mô tả & định dạng |
| :--- | :--- | :---: | :--- |
| **Số thứ tự** | `NO.`, `NO`, `STT`, `#`, `INDEX` | Không | Số thứ tự hiển thị và dùng để lọc phạm vi. Nếu bỏ trống, app tự đánh số `1, 2, 3...` |
| **Từ / Cụm từ tiếng Anh** | `WORD`, `Từ / Cụm từ`, `Từ vựng`, `VOCAB`, `ENGLISH` | **Có** | Từ hoặc cụm từ tiếng Anh (VD: `contribute`, `take over`, `Manufacturing plant`). Dòng trống cột này sẽ tự bỏ qua. |
| **Loại từ** | `WORD FORM`, `Loại từ`, `POS`, `PART OF SPEECH`, `FORM` | Không | Loại từ như `V`, `N`, `Adj`, `Adv`, `V,N`... Hiển thị thành nhãn nổi bật và dùng làm gợi ý trong game. |
| **Nghĩa Tiếng Việt** | `VIETNAMESE MEANING`, `Nghĩa tiếng Việt`, `Tiếng Việt`, `MEANING`, `Nghĩa` | **Nên có** | Nghĩa tiếng Việt của từ. **Bắt buộc có tối thiểu 4 nghĩa khác nhau** trong Sheet để dùng chế độ Kiểm tra trắc nghiệm 4 lựa chọn. |
| **Từ đồng / gần nghĩa** | `SYNONYMS`, `Đồng nghĩa`, `Gần nghĩa`, `SIMILAR` | Không | Danh sách từ đồng/gần nghĩa tự chọn, ngăn cách bằng dấu phẩy `,`, chấm phẩy `;` hoặc `/`. Nếu không có cột này, app tự tra qua API từ điển miễn phí. |
| **Nghĩa tiếng Anh / Cambridge** | `ENGLISH MEANING (CAMBRIDGE)`, `CAMBRIDGE`, `DEFINITION` | Không | Nếu ô chỉ ghi chữ `Tra Cambridge`, app tự ẩn và tạo link tra trực tiếp từ đó trên Cambridge Dictionary. |

### 2.3. Ví dụ bảng Google Sheet chuẩn

| NO. | WORD | WORD FORM | VIETNAMESE MEANING | SYNONYMS *(tùy chọn)* | ENGLISH MEANING (CAMBRIDGE) |
| :---: | :--- | :---: | :--- | :--- | :--- |
| 1 | contribute | V | đóng góp | donate, provide | Tra Cambridge |
| 2 | exposition | N | triển lãm | exhibition, fair | Tra Cambridge |
| 3 | take over | V | tiếp quản | acquire, assume | Tra Cambridge |
| 4 | patent | V,N | bằng sáng chế | copyright, license | Tra Cambridge |
| 5 | Manufacturing plant | N | Nhà máy sản xuất | factory | Tra Cambridge |

### 2.4. Lưu ý xử lý dữ liệu thông minh
- **Nhiều tab (Trang tính)**: Một file Sheet có thể chứa nhiều tab (VD: `Trang tính1`, `FINAL`).
  - Trên **Windows / macOS (Electron)**: App tự quét và liệt kê toàn bộ các tab để bấm chuyển nhanh.
  - Trên **Android / Web**: Do giới hạn CORS của trình duyệt với trang `htmlview`, bạn có thể dán trực tiếp link có chứa `#gid=...` của tab cần học hoặc nhập mã số `gid` vào ô **Nhập gid khác...**.
- **Dòng phụ đề tiếng Việt**: Các file có thêm 1 dòng phụ đề ngay dưới header (VD: `STT | Từ / Cụm từ | Nghĩa tiếng Việt`) sẽ được app tự động nhận diện và bỏ qua.
- **Ô nhiều dòng / khoảng trắng thừa**: Dữ liệu xuống dòng bên trong ô (VD: `"process\n"`) và các dòng trống cuối bảng đều được làm sạch tự động.

---

## 3. Hướng dẫn cài đặt (Windows, macOS & Android)

### 3.1. Cài đặt trên Windows (Bản Portable)
1. Tải tệp `Vocab-Classroom-1.0.0-Windows-Portable.exe` từ thư mục `01_Windows_Portable/`.
2. Chép tệp vào vị trí bất kỳ trên máy tính (Desktop, ổ D:, USB...). **Không cần cài đặt**, nhấn đúp để mở ngay.
3. Nếu Windows Defender SmartScreen hiện thông báo *"Windows protected your PC"*:
   - Nhấn **More info (Thông tin thêm)** → chọn **Run anyway (Vẫn chạy)**.

### 3.2. Cài đặt & Build trên macOS (`.dmg` / `.app`)
Do `electron-builder` yêu cầu môi trường **macOS** để tạo cấu trúc app bundle macOS, bạn có 2 cách:
1. **Build tự động trên GitHub Actions (không cần máy Mac)**: Mở repo trên GitHub → tab **Actions** → chạy workflow **Build macOS App (.dmg & .zip)** → tải artifact `Vocab-Classroom-macOS` (hỗ trợ cả Apple Silicon `arm64` và Intel `x64`).
2. **Build trực tiếp trên máy Mac** (từ file `vocab-classroom-source.zip` trong `03_Source_Code/`):
   ```bash
   chmod +x scripts/build-mac.sh
   ./scripts/build-mac.sh
   ```
   Sau đó mở file `.dmg` trong `release/` và kéo **Vocab Classroom** vào **Applications**. Lần đầu mở, nhấn chuột phải vào app → **Open** → **Open** (hoặc chạy `xattr -cr "/Applications/Vocab Classroom.app"`).

### 3.3. Cài đặt trên Android (File APK)
1. Tải tệp `Vocab-Classroom-Android.apk` từ thư mục `02_Android_APK/` về điện thoại hoặc máy tính bảng Android.
2. Mở tệp `.apk` từ trình quản lý tệp (Files) hoặc thông báo tải xuống.
3. Nếu hệ thống hỏi quyền bảo mật *"Cho phép cài đặt ứng dụng không rõ nguồn gốc"*, bật **Cho phép từ nguồn này (Allow from this source)** rồi nhấn **Cài đặt (Install)**.

---

## 4. Hướng dẫn sử dụng (Giảng dạy, Mini Games & Kiểm tra QR)

### Bước 1: Kết nối Google Sheet & đồng bộ cập nhật
1. Mở tab **Nguồn Google Sheet** (trên Windows/macOS nằm ở thanh điều hướng trên cùng; trên Android nằm ở thanh tab dưới đáy).
2. Dán link Google Sheet có quyền Xem (hoặc bấm **Dùng Sheet mẫu**) → nhấn **Tải dữ liệu**.
3. Dùng **Làm mới** hoặc bật **Tự làm mới** (`30 giây` / `1 phút` / `5 phút`) để phần mềm tự phát hiện khi Sheet có thêm/sửa từ.

### Bước 2: Quản lý Bảng điểm lớp học
Trên các màn hình **Bốc từ** và **Mini Games** luôn có **Bảng điểm lớp học**:
- Thêm/xóa từ 1–6 đội, nhấp đúp tên đội để đổi tên, chạm/click thẻ đội để chọn lượt, bấm `+` / `-` để cộng/trừ điểm.

### Bước 3: Bốc từ giảng dạy (Word Picker)
- **EN → Nghĩa Tiếng Việt**: Chiếu từ tiếng Anh, ẩn nghĩa Việt cho đến khi giáo viên nhấn **Hiện đáp án** (`Space`).
- **Đồng / Gần nghĩa**: Chọn chiều hỏi *Hiện từ gốc → Hỏi đồng nghĩa* hoặc *Hiện đồng nghĩa → Đoán từ gốc*.
- **Phím tắt máy tính (Windows / macOS)**: `Enter` hoặc `→` (Bốc từ tiếp theo), `Space` (Ẩn/Hiện đáp án), `S` (Phát âm).

### Bước 4: Tổ chức Mini Games lớp học
- **Hangman**: Đoán từng chữ cái (A–Z trên màn hình hoặc bàn phím), có gợi ý loại từ, nghĩa Việt và mở 1 chữ cái.
- **Charades**: Màn hình chờ che từ cho người diễn, đếm ngược `30s / 60s / 90s`, nút **Đúng +1** (`→` / `↑`) và **Bỏ qua** (`←` / `↓`).
- **Hot Seat**: Chữ siêu lớn trình chiếu cho đồng đội mô tả, tùy chọn hiện nghĩa Việt và gợi ý từ đồng nghĩa, có nút **Tạm ẩn** (`Space`) và đếm ngược `60s / 90s / 120s`.

### Bước 5: Chế độ Kiểm tra & Quét mã QR (Admin → Học viên)
1. Mở tab **Kiểm tra & QR** trong ứng dụng.
2. **Admin cấu hình đề kiểm tra**:
   - Đặt **Tên bài kiểm tra**, chọn **Số lượng câu hỏi**, **Thời gian làm bài (phút)** và **Phạm vi từ vựng (STT)**.
   - Chọn **Phân phối câu hỏi**: *Cùng 1 bộ đề cả lớp* (có tùy chọn xáo thứ tự câu & đáp án) hoặc *Ngẫu nhiên từng máy*.
   - Nhập hoặc chọn **Tab lưu điểm** trong Google Sheet chung (mặc định là `Vocab_Quiz` trên Spreadsheet `1XXzjtG_wcGkewVJnswNJz_WLQqipMdx0dIQKAyr1S1c`).
3. Bấm **Tạo mã QR Kiểm Tra** → bấm **Phóng to QR** để chiếu lên màn hình lớp học (hoặc **Tải ảnh QR** / **Copy link**).
4. **Học viên làm bài**:
   - Dùng camera điện thoại / Zalo quét mã QR → mở trang web kiểm tra (https://dotuannam.github.io/vocab-classroom/).
   - Nhập **Họ và tên** → bấm **Bắt đầu làm bài**.
   - Chọn đáp án Tiếng Việt đúng (`A / B / C / D`) cho từng từ tiếng Anh trước khi đồng hồ đếm ngược về `00:00` → bấm **Nộp bài**.
   - Học viên xem ngay **Tổng điểm**, **Thời gian làm bài** và **Chi tiết câu đúng/sai + đáp án đúng**.
5. **Admin xem điểm & công bố "MỜI BẠN LÊN XÓA BẢNG"**:
   - Điểm được tự động ghi vào tab `Vocab_Quiz` (gồm `ID`, `Timestamp`, `Name`, `Score`, `Total`, `Percentage`, `Test`, `Duration`).
   - Giáo viên nhập **Passcode Admin** ngay trong mục **Bảng điểm học viên** để theo dõi điểm trực tiếp. Khi bấm **Kết thúc & Gửi lệnh Xóa bảng** (hoặc bật *Tự động chốt khi hết giờ*), thiết bị của học viên có **tỉ lệ % thấp nhất lớp** sẽ tự động hiện thông báo lớn **"MỜI BẠN LÊN XÓA BẢNG"**.

---

## 5. Hướng dẫn tự build từ mã nguồn (Dành cho lập trình viên)

```bash
# 1. Cài đặt thư viện phụ thuộc
npm install

# 2. Chạy kiểm thử đơn vị (Vitest) & chạy bản Web Dev
npm test
npm run dev

# 3. Chạy & đóng gói Windows (Electron)
npm run electron:start
npx electron-builder --win portable

# 4. Đóng gói macOS (trên máy Mac)
npm run electron:build:mac

# 5. Đồng bộ & build APK Android (Capacitor)
npm run android:sync
cd android && ./gradlew assembleDebug
```

---

## 6. Xử lý sự cố thường gặp

- **Báo lỗi "Sheet đang ở chế độ riêng tư"**: Kiểm tra lại mục Chia sẻ trên Google Sheet từ vựng, đảm bảo đã chọn *Bất kỳ ai có đường liên kết → Người xem*.
- **Không tạo được đề kiểm tra QR**: Đảm bảo Google Sheet có ít nhất **4 từ có nghĩa Tiếng Việt khác nhau** để sinh đủ 4 lựa chọn trắc nghiệm.
- **Học viên quét QR không vào được web**: Kiểm tra kết nối mạng điện thoại và đảm bảo trang GitHub Pages (`https://dotuannam.github.io/vocab-classroom/`) đang hoạt động (có thể tùy chỉnh URL trong mục **Cấu hình Link**).
- **Dữ liệu offline**: Danh sách từ vựng và kết quả từ đồng nghĩa đã tra được lưu cache cục bộ (`localStorage`), giúp giảng dạy liên tục khi Wi-Fi lớp học chập chờn.
