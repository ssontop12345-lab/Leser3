import avatar20045343 from '../assets/images/avatar_20045343.jpg';
import avatar3846160 from '../assets/images/avatar_3846160.jpg';
import avatar8076100 from '../assets/images/avatar_8076100.jpg';
import avatar7314038 from '../assets/images/avatar_7314038.jpg';
import avatar13472088 from '../assets/images/avatar_13472088.jpg';
import avatar40035691 from '../assets/images/avatar_40035691.jpg';
import avatar28728368 from '../assets/images/avatar_28728368.jpg';
import avatar3738345 from '../assets/images/avatar_3738345.jpg';

export const PRODUCT_IMAGES = {
  front: '/assets/aistudio/mogod_image_2_1795950063090.jpg_8aba7e94.jpg',
  head: '/assets/aistudio/mogod_image_3_1795950063309.jpg_09a11dc3.jpg',
  kit: '/assets/aistudio/screen_25eec17a.jpeg',
  usage: '/assets/aistudio/mogod_image_1_1795950063487.jpg_893fdde0.jpg',
  boxKit: '/assets/aistudio/screen_f81d6b21.jpeg',
  boxFront: '/assets/aistudio/mogod_image_14_1795950063270.jpg_24190a98.jpg',
  flatlayKit: '/assets/aistudio/screen_468e4d89.jpeg',
  adapter: '/assets/aistudio/mogod_image_5_1795950063267.jpg_e7bd5c3f.jpg',
  glasses: '/assets/aistudio/mogod_image_6_1795950063289.jpg_2d5def00.jpg',
  razor: '/assets/aistudio/mogod_image_4_1795950063156.jpg_bd3b9240.jpg',
  routineComparison: '/assets/aistudio/screen_ef6927a8.jpeg',
  vanityDisplay: '/assets/aistudio/screen_d075c4bc.jpeg',
} as const;

export const KIT_ITEM_GALLERY = [
  {
    src: PRODUCT_IMAGES.boxKit,
    title: 'العلبة الكاملة مع الملحقات',
    caption: 'جهاز IPL مع العلبة ودليل المستخدم ومحوّل الطاقة',
    alt: 'صورة حقيقية لعلبة جهاز LASER BEAUTY 3.0 مع الجهاز ودليل المستخدم ومحوّل الطاقة',
  },
  {
    src: PRODUCT_IMAGES.boxFront,
    title: 'العلبة الخارجية الرسمية',
    caption: 'علبة الجهاز الرسمية — إصدار Eu White',
    alt: 'العلبة الخارجية الرسمية لجهاز IPL Hair removal instrument Eu White',
  },
  {
    src: PRODUCT_IMAGES.adapter,
    title: 'محوّل الطاقة الكهربائي',
    caption: 'محوّل الطاقة المرفق للتشغيل السلكي المباشر',
    alt: 'محوّل الطاقة الكهربائي الأبيض المرفق مع جهاز IPL',
  },
  {
    src: PRODUCT_IMAGES.glasses,
    title: 'نظارة الحماية للعين',
    caption: 'نظارة حماية مخصصة للاستخدام أثناء الجلسة',
    alt: 'نظارة الحماية الداكنة المرفقة مع جهاز IPL',
  },
  {
    src: PRODUCT_IMAGES.razor,
    title: 'شفرة الحلاقة المرفقة',
    caption: 'شفرة تحضير البشرة قبل الجلسة (مغلفة)',
    alt: 'شفرة الحلاقة المرفقة في عبوتها المغلقة لتحضير البشرة قبل الجلسة',
  },
] as const;

export const GUIDE_STORY_CARDS = [
  {
    src: '/assets/aistudio/IMG-20261126-WA0015_c58f6f7e.jpg',
    phase: 'قبل الجلسة',
    title: 'الحلاقة بالشفرة قبل ٢٤ ساعة',
    alt: 'بطاقة إرشادية قبل الجلسة: إزالة الشعر بالشفرة قبل ٢٤ ساعة وتنظيف البشرة وتجفيفها',
  },
  {
    src: '/assets/aistudio/IMG-20261126-WA0014_80a16eb1.jpg',
    phase: 'طريقة الاستخدام',
    title: 'تثبيت الجهاز بشكل عمودي',
    alt: 'بطاقة إرشادية: تثبيت الجهاز بشكل عمودي على البشرة والضغط على زر الومضة',
  },
  {
    src: '/assets/aistudio/IMG-20261126-WA0011_e11673ee.jpg',
    phase: 'أثناء الجلسة',
    title: 'لبس النظارات والبدء بأقل درجة',
    alt: 'بطاقة إرشادية أثناء الجلسة: لبس النظارات والبدء بأقل درجة طاقة',
  },
  {
    src: '/assets/aistudio/IMG-20261126-WA0013_c1815a67.jpg',
    phase: 'انتبهي لهالنقطة',
    title: 'عدم تكرار الومضة على نفس المكان',
    alt: 'بطاقة إرشادية: عدم تكرار الومضة على نفس المكان لتجنّب تهيّج البشرة',
  },
  {
    src: '/assets/aistudio/IMG-20261126-WA0012_2a13cb53.jpg',
    phase: 'النتائج المتوقعة',
    title: 'متى تبين النتيجة؟',
    alt: 'بطاقة توضيحية: النتيجة تختلف من وحدة للثانية وتعتمد على طبيعة البشرة والشعر والالتزام',
  },
] as const;

export const AVATAR_IMAGES = {
  p1: avatar20045343,
  p2: avatar3846160,
  p3: avatar8076100,
  p4: avatar7314038,
  p5: avatar13472088,
  p6: avatar40035691,
  p7: avatar28728368,
  p8: avatar3738345,
};

export const MARKETING_VIDEOS = [
  {
    id: 'promo_video_1',
    src: '/assets/aistudio/laser_beauty_ad_rose_v4_1a6434a9.mp4',
    title: 'فيديو إعلاني: عرض جهاز LASER BEAUTY 3.0',
    description: 'مقطع إعلاني ترويجي جاهز للنشر على ريلز إنستغرام وتيك توك وستوري واتساب.',
    fileName: 'laser-beauty-promo-rose.mp4',
    fileSizeLabel: '12.0 MB',
    subTag: 'فيديو إعلاني',
    body: 'ودّعي مواعيد الصالون وتكاليفه ✨ جهاز LASER BEAUTY 3.0 المنزلي بتقنية IPL يرتب جلساتج ببيتج وبأقل وقت.\n• السعر: ٥٠,٠٠٠ د.ع فقط\n• التوصيل بغداد ٣,٠٠٠ د.ع — المحافظات ٥,٠٠٠ د.ع\n• الدفع نقداً عند الاستلام\n\nاطلبيه هسه من الرابط أو راسليني عالخاص 💌',
  },
  {
    id: 'promo_video_2',
    src: '/assets/aistudio/VID_20261119_152702_593_26fa01e5.mp4',
    title: 'فيديو عرض حقيقي للجهاز والملحقات',
    description: 'لقطة سريعة وواقعية للجهاز وملحقاته داخل العلبة لتوضيح الشكل الحقيقي للزبونة.',
    fileName: 'laser-beauty-unboxing-short.mp4',
    fileSizeLabel: '5.3 MB',
    subTag: 'استعراض واقعي',
    body: 'هذا هو الجهاز الحقيقي على الطبيعة 🌸 يجي كامل بالعلبة ويا محوّل الطاقة، نظارة الحماية، شفرة الحلاقة، ودليل الاستخدام.\nالسعر ٥٠,٠٠٠ د.ع والدفع عند الاستلام لكل محافظات العراق 🇮🇶',
  },
  {
    id: 'promo_video_3',
    src: '/assets/aistudio/VID_20261119_152650_377_11e044f6.mp4',
    title: 'فيديو ستوري سريع — تفاصيل الجهاز',
    description: 'فيديو عمودي خفيف مناسب لستوري إنستغرام وفيسبوك وحالات واتساب.',
    fileName: 'laser-beauty-story-details.mp4',
    fileSizeLabel: '6.6 MB',
    subTag: 'ستوري / تيك توك',
    body: 'ليش تدفعين أكثر بالعيادات إذا تكدرين تسوين جلساتج ببيتج؟ 🤍\nجهاز LASER BEAUTY 3.0 بـ ٥٠ ألف بس، توصيل لباب البيت بغداد ٣ آلاف والمحافظات ٥ آلاف. دزّي رسالتج لتثبيت الطلب!',
  },
  {
    id: 'promo_video_4',
    src: '/assets/aistudio/VID_20261120_045238_116_bsl_36a6e4ba.mp4',
    title: 'فيديو تعريفي شامل — تجربة الاستخدام والطلب',
    description: 'مقطع توضيحي يشجع الزبونات على الطلب المباشر ويبرز سهولة الاستخدام بالبيت.',
    fileName: 'laser-beauty-full-intro.mp4',
    fileSizeLabel: '22.0 MB',
    subTag: 'ريلز كامل',
    body: 'عناية هادئة ومرتبة من بيتج ✨ جهاز IPL المنزلي من LASER BEAUTY 3.0 — السعر ٥٠,٠٠٠ د.ع والدفع عند الاستلام بعد فحص الطلب.\nللطلب اكتبي اسمج وعنوانج أو اطلبي مباشرة من الرابط بالبايو 👇',
  },
] as const;

