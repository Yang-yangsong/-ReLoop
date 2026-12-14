USE reloop_product;
-- 仅补充缺少的样例，保留已有商品的状态和交易关联。
INSERT INTO product(seller_id,category_id,name,description,price,image,quality,location,status)
SELECT s.seller,s.category,s.title,s.note,s.price,s.image,s.quality,s.location,'ON_SALE'
FROM (
  SELECT 2 seller,7 category,'海军蓝便携望远镜' title,'周末观鸟用，调焦顺畅，配颈带和镜头盖。' note,96 price,'binoculars' image,'九成新' quality,'观景台' location,0 seq
  UNION ALL
  SELECT 3 seller,2 category,'木杆彩铅六色组' title,'速写课剩下的一组短杆彩铅，笔芯没有断，送一个小卷笔刀。' note,12 price,'pencils' image,'八成新' quality,'美术楼' location,1 seq
  UNION ALL
  SELECT 4 seller,5 category,'帆布手提袋 · 落日' title,'校刊市集买的厚帆布袋，放得下 A4 画册，内侧有个钥匙袋。' note,22 price,'tote' image,'九成新' quality,'校史馆' location,2 seq
  UNION ALL
  SELECT 2 seller,7 category,'薄荷绿一次成像相机' title,'装过三盒相纸，闪光灯正常，电池仓干净，不含相纸。' note,238 price,'instant' image,'九成新' quality,'艺术楼' location,3 seq
  UNION ALL
  SELECT 3 seller,1 category,'无线鼠标 · 鼠尾草绿' title,'蓝牙和接收器两种连接方式，接收器在电池盖内。' note,49 price,'mouse' image,'九成新' quality,'信息楼' location,4 seq
  UNION ALL
  SELECT 4 seller,4 category,'枫木小鱼板' title,'橘色软轮，前后板边有擦痕，适合平地代步，现场可以试滑。' note,110 price,'skate' image,'八成新' quality,'轮滑场' location,5 seq
  UNION ALL
  SELECT 2 seller,1 category,'桌面音箱 · 胡桃木色' title,'平时接电脑听播客，旋钮顺滑，带电源和音频线。' note,88 price,'speaker' image,'九成新' quality,'北苑食堂' location,6 seq
  UNION ALL
  SELECT 3 seller,2 category,'横线手账本 · 靛蓝' title,'全新空白内页，后封有收纳袋，附书签和松紧带。' note,16 price,'notebook' image,'全新' quality,'图书馆东侧' location,7 seq
  UNION ALL
  SELECT 4 seller,5 category,'灯芯绒棒球帽 · 松绿' title,'后面可调节大小，只戴过一次，已清洗晾干。' note,32 price,'cap' image,'九成新' quality,'操场入口' location,8 seq
  UNION ALL
  SELECT 2 seller,6 category,'复古掌机 · 柠檬黄' title,'十字键和扬声器正常，屏幕有贴膜，带收纳包和充电线。' note,139 price,'console' image,'九成新' quality,'大学生活动中心' location,9 seq
  UNION ALL
  SELECT 3 seller,3 category,'陶瓷马克杯 · 砖红' title,'社团抽奖拿到的，没用过，杯底有轻微釉点。' note,24 price,'mug' image,'全新' quality,'南苑宿舍' location,10 seq
  UNION ALL
  SELECT 4 seller,3 category,'双铃闹钟 · 珊瑚红' title,'早八救星，走时正常。搬宿舍换了电子钟，带一节新电池。' note,27 price,'clock' image,'九成新' quality,'东区食堂' location,11 seq
  UNION ALL
  SELECT 2 seller,4 category,'碳素羽毛球拍' title,'上个月换的手胶，拍框两处掉漆，附半截拍套。' note,85 price,'racket' image,'八成新' quality,'羽毛球馆' location,12 seq
  UNION ALL
  SELECT 3 seller,6 category,'调频收音机 · 海湾蓝' title,'校广播站退社留念，能收到校园电台，天线伸缩正常。' note,65 price,'radio' image,'九成新' quality,'广播站' location,13 seq
  UNION ALL
  SELECT 4 seller,1 category,'紧凑机械键盘 · 奶咖' title,'茶轴有线键盘，空格键换了暖橙色，附原来的键帽和拔键器。' note,128 price,'keyboard' image,'九成新' quality,'计算机楼' location,14 seq
  UNION ALL
  SELECT 2 seller,6 category,'随身听空白磁带 C60' title,'透明盒和手写歌单纸都在，A、B 两面各能录三十分钟，未录制。' note,19 price,'cassette' image,'全新' quality,'音乐教室' location,15 seq
) s
WHERE NOT EXISTS (SELECT 1 FROM product p WHERE p.image=s.image AND p.seller_id=s.seller)
ORDER BY s.seq;
