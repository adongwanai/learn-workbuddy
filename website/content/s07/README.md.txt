使用 Python 3.14 和 learn-workbuddy 固定版本 8f74e678eacc654a9beb69c224ceaa120560680b。
在可写的临时目录里保存并检查同目录的 verify.py.txt，把 WB 指向上游仓库根目录。
WB=/path/to/learn-workbuddy
env -i "$(command -v python3)" -I -B -S verify.py.txt "$WB"
对照 observed.txt 中的 A.publications。每行分别记录状态、代次、消息数。
脚本核对原件摘要，使用假监听器和临时目录。浏览器只核对受限恢复逻辑，不会启动真实服务。
