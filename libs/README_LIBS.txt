THƯ MỤC THƯ VIỆN OFFLINE (libs/)
================================
Toàn bộ thư viện và font tiếng Việt đã được tải sẵn để chạy 100% offline (file://)
và trên GitHub Pages.

1. libs/html-to-image.js
   - Bản minified UMD gắn biến toàn cục window.htmlToImage (v1.11.13).
   - Link tải tay dự phòng:
     https://cdn.jsdelivr.net/npm/html-to-image@1.11.13/dist/html-to-image.js
   - Fallback an toàn (khi thiếu file cục bộ):
     Có thể dự phòng nạp từ CDN trên hoặc hiển thị thông báo kiểm tra window.htmlToImage.

2. libs/fonts/ (đầy đủ bảng mã Latin + Tiếng Việt: ă â đ ê ô ơ ư ế ệ ộ ữ...)
   * Bộ Inter (cho iOS):
     - Inter-Regular.woff2  : https://rsms.me/inter/font-files/Inter-Regular.woff2
     - Inter-Medium.woff2   : https://rsms.me/inter/font-files/Inter-Medium.woff2
     - Inter-SemiBold.woff2 : https://rsms.me/inter/font-files/Inter-SemiBold.woff2
     - Inter-Bold.woff2     : https://rsms.me/inter/font-files/Inter-Bold.woff2

   * Bộ Roboto (cho Android):
     - Roboto-Regular.woff2 : https://cdn.jsdelivr.net/npm/roboto-fontface@0.10.0/fonts/roboto/Roboto-Regular.woff2
     - Roboto-Medium.woff2  : https://cdn.jsdelivr.net/npm/roboto-fontface@0.10.0/fonts/roboto/Roboto-Medium.woff2
     - Roboto-Bold.woff2    : https://cdn.jsdelivr.net/npm/roboto-fontface@0.10.0/fonts/roboto/Roboto-Bold.woff2

   * Fallback CSS an toàn nếu thiếu file font:
     - iOS    : 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif
     - Android: 'Roboto', "Segoe UI", -apple-system, sans-serif
