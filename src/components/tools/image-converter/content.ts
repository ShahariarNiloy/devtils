import type { ToolContentProps } from "@/components/shared/tool-content";

/**
 * Copy for the image converter: the hub page plus twelve format-pair pages,
 * all rendered by the same tool. Each pair has its own reasons, caveats and
 * FAQs — what happens to transparency, animation, quality and size for that
 * pair — so no page is the hub with two words swapped. Keyed by tool slug.
 *
 * Only claim what the converter does: in-browser (workers + WASM codecs),
 * JPG/PNG/WebP/AVIF out, HEIC in only, three quality levels, white behind
 * transparency in JPG, first frame of animations, EXIF orientation applied,
 * other metadata dropped, no resizing.
 */
export const IMAGE_CONVERTER_SEO: Record<string, ToolContentProps> = {
  "image-converter": {
    intro:
      "Convert images between JPG (JPEG), PNG, WebP and AVIF, and open iPhone HEIC photos, right in your browser. Drop in one file or a whole folder's worth, pick a format and a quality level, and see every file's size before and after — including when the new file is bigger. MozJPEG, libwebp, libavif and oxipng run as WebAssembly in background workers, so nothing is uploaded and it keeps working offline.",
    usesTitle: "Which format to pick",
    usesNote: "The four outputs, and what each is for.",
    useCases: [
      {
        tag: "JPG",
        tint: "clay",
        title: "",
        description:
          "Photos that must open anywhere: email, upload forms, older software, print shops. No transparency.",
      },
      {
        tag: "PNG",
        tint: "teal",
        title: "",
        description:
          "Screenshots, logos, UI and files you'll edit again. Lossless and keeps transparency, but heavy for photos.",
      },
      {
        tag: "WebP",
        tint: "sage",
        title: "",
        description:
          "Websites and CMS uploads. Much lighter than JPG or PNG, keeps transparency, opens in every current browser.",
      },
      {
        tag: "AVIF",
        tint: "rose",
        title: "",
        description:
          "The smallest photos for the web, with transparency. Slower to encode, and older apps may not open it.",
      },
    ],
    faqs: [
      {
        question: "Are my images uploaded?",
        answer:
          "No. Decoding and encoding happen in Web Workers in this tab, using WebAssembly builds of the codecs. Once the page has loaded you can even go offline and keep converting.",
      },
      {
        question: "Which formats can I convert?",
        answer:
          "You can open JPG/JPEG, PNG, WebP, AVIF, GIF and HEIC/HEIF, and save as JPG, PNG, WebP or AVIF. HEIC can be read but not written — it's mostly an Apple camera format, so there's little reason to create it.",
      },
      {
        question: "What do Best, High and Smaller mean?",
        answer:
          "They're the quality levels for JPG, WebP and AVIF. High is the default and suits most photos; Best keeps more fine detail for printing or archiving; Smaller trades some detail for the lightest file. PNG is always lossless, so it has no quality setting.",
      },
      {
        question: "What happens to transparent backgrounds?",
        answer:
          "PNG, WebP and AVIF keep them. JPG can't store transparency, so transparent areas are filled with white.",
      },
      {
        question: "Why is a converted file bigger than the original?",
        answer:
          "Usually because you went from a lossy format to a lossless one (JPG → PNG), or from a newer format to an older one (AVIF → JPG). We show the real before and after size for every file, including when it grows, instead of hiding it.",
      },
      {
        question: "Do animated GIFs and WebPs stay animated?",
        answer:
          "No. Only the first frame is converted, so you get a still image.",
      },
      {
        question: "Will the colours change?",
        answer:
          "They shouldn't. Embedded colour profiles are kept where the output format supports them, and wide-gamut images (like iPhone photos in Display P3) are converted to sRGB when needed. If a profile can't be kept, or the source is a CMYK JPEG, you'll see a warning.",
      },
      {
        question: "Is there a limit on files?",
        answer:
          "No count limit, no sign-up and no watermark. Your device's memory is the practical limit for very large batches. Download files one by one or all at once as a ZIP.",
      },
    ],
    relatedSlugs: ["png-to-webp", "jpg-to-png", "heic-to-jpg", "image-compressor"],
  },

  "png-to-jpg": {
    intro:
      "Convert PNG to JPG (JPEG) when a PNG is too big or simply not accepted. Photos and exported artwork saved as PNG are often several times larger than they need to be; as JPG they fit under upload limits, attach to email and open in anything. Transparent areas become white, since JPG has no transparency. Conversion happens in your browser with MozJPEG — nothing is uploaded.",
    usesTitle: "When PNG → JPG makes sense",
    usesNote: "And when it doesn't.",
    useCases: [
      {
        tag: "Upload limits",
        tint: "clay",
        title: "",
        description:
          "Job portals, visa and government forms that say “JPG only, max 2 MB” and reject a 6 MB PNG photo.",
      },
      {
        tag: "Photos saved as PNG",
        tint: "teal",
        title: "",
        description:
          "Exports from editors or phone apps that chose PNG for a photo. JPG is the right home for it, at a fraction of the size.",
      },
      {
        tag: "Print & email",
        tint: "sage",
        title: "",
        description:
          "Print labs and many email recipients expect JPEG. It opens everywhere, with no surprises.",
      },
      {
        tag: "Skip it for logos",
        tint: "rose",
        title: "",
        description:
          "Logos and icons with a transparent background get a white box in JPG. Try PNG → WebP to shrink them and keep transparency.",
      },
    ],
    faqs: [
      {
        question: "What happens to the transparent background?",
        answer:
          "It's filled with white, because JPG can't store transparency. That's fine for a logo going on a white page, but it will show as a white box on a dark one — use WebP or keep the PNG there.",
      },
      {
        question: "Is JPG the same as JPEG?",
        answer:
          "Yes. .jpg and .jpeg are two spellings of the same format's extension; anything that accepts one accepts the other.",
      },
      {
        question: "Why does text in my screenshot look fuzzy as JPG?",
        answer:
          "JPG is built for photos. Around sharp edges like text and UI lines it leaves faint smudges. The Best level reduces them; for screenshots you'll share on the web, PNG → WebP usually gives a small file with crisp text.",
      },
      {
        question: "How much smaller will it get?",
        answer:
          "For photos, often dramatically — a PNG photo can be several times the size of a good JPG. For flat graphics with few colours the gain is smaller, and the JPG can occasionally be bigger. Each file shows its real before and after size.",
      },
      {
        question: "Will I lose quality?",
        answer:
          "JPG is lossy, so a little detail is traded for size. At High most photos look the same as the PNG; choose Best for print, or Smaller when the size limit is tight.",
      },
      {
        question: "Can I convert a folder of PNGs?",
        answer:
          "Yes. Drop them all in, and download each JPG on its own or all of them as one ZIP. Files are processed on your device and never uploaded.",
      },
    ],
    relatedSlugs: ["jpg-to-png", "png-to-webp", "png-to-avif", "image-compressor", "image-converter"],
  },

  "png-to-webp": {
    intro:
      "Convert PNG to WebP to cut image weight on your site while keeping transparent backgrounds. Logos, product cut-outs, UI screenshots and illustrations usually come out far smaller than the PNG, which helps page speed and Core Web Vitals and clears Lighthouse's “serve images in modern formats” audit. Encoding runs in your browser with libwebp; nothing is uploaded.",
    usesTitle: "Where WebP pays off",
    usesNote: "PNG's transparency, at a fraction of the weight.",
    useCases: [
      {
        tag: "Product cut-outs",
        tint: "clay",
        title: "",
        description:
          "Shop images on transparent backgrounds stay transparent, and the page loads faster.",
      },
      {
        tag: "Core Web Vitals",
        tint: "teal",
        title: "",
        description:
          "A heavy PNG hero image is a common cause of slow LCP. Swapping it for WebP is often the quickest win.",
      },
      {
        tag: "Screenshots in docs",
        tint: "sage",
        title: "",
        description:
          "Blog posts and docs full of PNG screenshots get lighter without text turning blurry.",
      },
      {
        tag: "Design hand-off",
        tint: "rose",
        title: "",
        description:
          "PNG exports from Figma or Sketch, made web-ready before they reach the codebase.",
      },
    ],
    faqs: [
      {
        question: "Is transparency kept?",
        answer:
          "Yes. WebP supports an alpha channel, so transparent and semi-transparent areas — soft shadows, anti-aliased edges — carry over.",
      },
      {
        question: "Can every browser show WebP?",
        answer:
          "Every current version of Chrome, Edge, Firefox and Safari can. Most CMSs and site builders accept WebP uploads today; very old setups may not, in which case WebP → PNG converts back.",
      },
      {
        question: "How much smaller will my PNG get?",
        answer:
          "It depends on the image. Photos and gradients shrink the most; tiny icons with a handful of colours may barely change, and occasionally an already well-optimised PNG is smaller. You'll see the real sizes for each file, either way.",
      },
      {
        question: "Will edges and text stay sharp?",
        answer:
          "At High and Best, yes for typical logos and screenshots. Smaller can soften very fine lines and small text, so check those before you ship.",
      },
      {
        question: "Should I use AVIF instead?",
        answer:
          "AVIF is often smaller still, especially for photographic images, but it encodes more slowly and some upload forms and older apps don't accept it yet. WebP is the safe, widely accepted choice; you can serve both with a <picture> element.",
      },
      {
        question: "Are my files uploaded?",
        answer:
          "No. Conversion happens on your device, in this tab. Convert as many PNGs as you like and download them separately or as a ZIP.",
      },
    ],
    relatedSlugs: ["webp-to-png", "png-to-avif", "jpg-to-webp", "image-compressor", "image-converter"],
  },

  "png-to-avif": {
    intro:
      "Convert PNG to AVIF for the lightest web images that still keep a transparent background. AVIF typically beats both PNG and WebP on size for photographic content and smooth gradients, which makes it a strong choice for hero images and large product shots. Encoding uses libavif in your browser — slower than WebP, but nothing is uploaded and you can keep working while it runs.",
    usesTitle: "Good PNG → AVIF candidates",
    usesNote: "Big images where every kilobyte counts.",
    useCases: [
      {
        tag: "Hero images",
        tint: "clay",
        title: "",
        description:
          "Large above-the-fold artwork exported as PNG. AVIF is usually the biggest single cut to LCP.",
      },
      {
        tag: "Transparent renders",
        tint: "teal",
        title: "",
        description:
          "3D renders and product shots on transparent backgrounds — smooth shading compresses especially well.",
      },
      {
        tag: "Gradients",
        tint: "sage",
        title: "",
        description:
          "Soft backgrounds and illustrations that are huge as PNG and prone to banding as JPG.",
      },
      {
        tag: "Not for tiny icons",
        tint: "rose",
        title: "",
        description:
          "Small flat icons gain little. An SVG or an optimised PNG is often just as light.",
      },
    ],
    faqs: [
      {
        question: "Does AVIF keep transparency?",
        answer:
          "Yes. Transparent and semi-transparent pixels carry over, so cut-outs and soft shadows look the same as in the PNG.",
      },
      {
        question: "Why does AVIF take longer than WebP?",
        answer:
          "The AVIF encoder searches much harder for a compact result. That's where the size savings come from. It runs in a background worker, so the page stays responsive while big files encode.",
      },
      {
        question: "Can browsers display AVIF?",
        answer:
          "Current Chrome, Edge, Firefox and Safari (16 and later) all can. If you need to support older browsers, serve AVIF in a <picture> element with a WebP or PNG fallback.",
      },
      {
        question: "Will text and sharp lines suffer?",
        answer:
          "At Smaller, AVIF can smooth away fine detail and small text. For screenshots or UI with lots of text, use Best — or keep PNG or WebP for those images.",
      },
      {
        question: "Can I upload AVIF to my CMS?",
        answer:
          "Many now accept it — recent WordPress versions do when the server's image library supports AVIF — but some platforms and upload forms still don't. If yours rejects it, PNG → WebP is the widely accepted alternative.",
      },
      {
        question: "Are the PNGs uploaded anywhere?",
        answer:
          "No. Everything is decoded and encoded on your device. Convert a batch and download it as a ZIP.",
      },
    ],
    relatedSlugs: ["png-to-webp", "avif-to-png", "jpg-to-avif", "image-compressor", "image-converter"],
  },

  "jpg-to-png": {
    intro:
      "Convert JPG (JPEG) to PNG when you need a lossless copy: to edit without adding a new round of JPEG compression each time you save, or because a site, template or app only takes PNG. Be aware the PNG will be larger — often several times — and it can't restore detail the JPG already lost. Files are converted and optimised with oxipng in your browser; nothing is uploaded.",
    usesTitle: "Why convert JPG to PNG",
    usesNote: "The honest reasons — and one myth.",
    useCases: [
      {
        tag: "Editing",
        tint: "clay",
        title: "",
        description:
          "Each JPG save loses a little more. Work on a PNG copy and the image only degrades once, when you export.",
      },
      {
        tag: "PNG-only uploads",
        tint: "teal",
        title: "",
        description:
          "Templates, game mods, sticker and icon uploads, and some forms that accept only PNG.",
      },
      {
        tag: "Overlays & text",
        tint: "sage",
        title: "",
        description:
          "Adding captions, arrows or UI on top? PNG keeps those new sharp edges clean.",
      },
      {
        tag: "Myth: better quality",
        tint: "rose",
        title: "",
        description:
          "PNG can't undo JPEG artefacts. It preserves the JPG exactly as it is, artefacts included.",
      },
    ],
    faqs: [
      {
        question: "Will converting to PNG improve the quality?",
        answer:
          "No. Detail the JPG discarded is gone. The PNG is a pixel-exact copy of the JPG as it is now — the benefit is that it won't lose anything more.",
      },
      {
        question: "Why is the PNG so much bigger?",
        answer:
          "PNG is lossless, and photos have lots of fine noise that lossless compression can't throw away. We optimise every PNG with oxipng, but a photo will still usually grow. Each file shows its size before and after, growth included.",
      },
      {
        question: "Will the background become transparent?",
        answer:
          "No. JPG has no transparency, so the PNG is fully opaque with the same background. Removing a background is a separate step in an image editor.",
      },
      {
        question: "Why was my photo sideways before but upright now?",
        answer:
          "Phones often store photos sideways with an orientation tag. We apply that tag, so the PNG is upright everywhere — even in apps that ignore the tag.",
      },
      {
        question: "What about CMYK JPEGs?",
        answer:
          "Some print-ready JPEGs use CMYK. They're converted for screen, and you'll get a warning, since the colours can differ from the print version.",
      },
      {
        question: "Is my photo uploaded?",
        answer:
          "No. Conversion happens in your browser, and camera details and GPS location aren't copied into the PNG.",
      },
    ],
    relatedSlugs: ["png-to-jpg", "jpg-to-webp", "webp-to-png", "image-compressor", "image-converter"],
  },

  "jpg-to-webp": {
    intro:
      "Convert JPG (JPEG) photos to WebP to make web pages lighter. At similar visual quality WebP is usually noticeably smaller than JPEG, which speeds up blogs, galleries and product pages and helps your Core Web Vitals. Camera details and GPS location aren't carried over, which is handy before publishing photos. Encoding runs in your browser with libwebp — nothing is uploaded.",
    usesTitle: "Where JPG → WebP helps",
    usesNote: "Mostly the web; not email.",
    useCases: [
      {
        tag: "Blog & recipe photos",
        tint: "clay",
        title: "",
        description:
          "Image-heavy posts load faster when every photo is WebP instead of JPEG.",
      },
      {
        tag: "Shop listings",
        tint: "teal",
        title: "",
        description:
          "Product galleries on WooCommerce, Shopify themes or a custom store — lighter pages, same look.",
      },
      {
        tag: "PageSpeed audits",
        tint: "sage",
        title: "",
        description:
          "Clears Lighthouse's “serve images in modern formats” for photos you control.",
      },
      {
        tag: "Keep JPG for email",
        tint: "rose",
        title: "",
        description:
          "Some email clients, notably Outlook on Windows, don't show WebP reliably. Newsletters are safer with JPEG.",
      },
    ],
    faqs: [
      {
        question: "How much smaller is WebP than JPG?",
        answer:
          "Often around a quarter to a third smaller at similar quality, though it varies by photo. We show each file's real before and after size; if a JPG was already heavily compressed, the saving can be small.",
      },
      {
        question: "Will my photos lose quality?",
        answer:
          "Converting one lossy format to another adds a second, small round of loss. At High it's hard to spot; use Best when the photos matter. If you still have the original camera file or PNG, convert from that instead.",
      },
      {
        question: "Do all browsers support WebP?",
        answer:
          "Yes, every current major browser does. The places WebP can still fail are some email clients, older desktop software and a few upload forms.",
      },
      {
        question: "WebP or AVIF for photos?",
        answer:
          "AVIF usually wins on size, but it's slower to encode and less widely accepted outside browsers. WebP is the dependable choice; switch the output to AVIF here if you want to compare.",
      },
      {
        question: "Is EXIF data kept?",
        answer:
          "The orientation is applied so photos stay upright; other metadata — camera model, settings, GPS location — isn't copied into the WebP.",
      },
      {
        question: "Can I convert a whole album?",
        answer:
          "Yes. Drop in as many JPGs as you like and download them one by one or as a single ZIP. They never leave your device.",
      },
    ],
    relatedSlugs: ["webp-to-jpg", "jpg-to-avif", "png-to-webp", "image-compressor", "image-converter"],
  },

  "jpg-to-avif": {
    intro:
      "Convert JPG (JPEG) photos to AVIF for the smallest photo files the web supports today. AVIF does especially well on skies, skin and other smooth areas where JPEG shows blocks and banding, so photo-heavy sites — galleries, property listings, travel and food blogs — can cut a lot of weight. It encodes more slowly than WebP. Everything runs in your browser with libavif; nothing is uploaded.",
    usesTitle: "Who gains most",
    usesNote: "Sites where photos are most of the page weight.",
    useCases: [
      {
        tag: "Galleries & portfolios",
        tint: "clay",
        title: "",
        description:
          "Large photos at high quality, in far fewer bytes than JPEG.",
      },
      {
        tag: "Property & travel",
        tint: "teal",
        title: "",
        description:
          "Listing pages with dozens of wide shots — skies and walls compress especially well.",
      },
      {
        tag: "Mobile visitors",
        tint: "sage",
        title: "",
        description:
          "Smaller photos mean faster loads and less data on slow connections.",
      },
      {
        tag: "Serve with a fallback",
        tint: "rose",
        title: "",
        description:
          "Use <picture> with your JPG or a WebP as fallback for older browsers and apps.",
      },
    ],
    faqs: [
      {
        question: "Is AVIF better than WebP for photos?",
        answer:
          "Usually smaller at the same visual quality, especially for smooth gradients. WebP is faster to encode and more widely accepted by upload forms and apps. Try both here — the sizes are shown per file.",
      },
      {
        question: "Why is AVIF encoding slow?",
        answer:
          "AVIF spends far more effort finding a compact encoding than JPEG does. Large photos can take several seconds each. It runs in background workers, so the page stays usable.",
      },
      {
        question: "Will fine detail survive?",
        answer:
          "At High and Best, yes for most photos. Smaller can smooth very fine texture like grass, hair or fabric; check a few before converting a whole set.",
      },
      {
        question: "Can every browser show AVIF?",
        answer:
          "Current Chrome, Edge, Firefox and Safari 16+ can. Older browsers and much desktop software can't, which is why a <picture> fallback is a good idea.",
      },
      {
        question: "Do I lose quality converting JPG to AVIF?",
        answer:
          "A little — it's a second lossy encode on top of the JPG's. Start from the original camera file if you have it, and use Best for photos that matter.",
      },
      {
        question: "Are photos uploaded, and is the location kept?",
        answer:
          "Nothing is uploaded; it all happens on your device. GPS location and camera details aren't copied into the AVIF, and photos are turned upright using their orientation tag.",
      },
    ],
    relatedSlugs: ["avif-to-jpg", "jpg-to-webp", "png-to-avif", "image-compressor", "image-converter"],
  },

  "webp-to-png": {
    intro:
      "Convert WebP to PNG when an image saved from a website won't open in your editor, slide deck or design tool. PNG is supported nearly everywhere, it keeps transparent backgrounds, and it's lossless, so it won't degrade further while you edit. The file will usually be larger than the WebP. Animated WebPs give you their first frame. Nothing is uploaded — it runs in your browser.",
    usesTitle: "Why WebP → PNG",
    usesNote: "Usually: “Save image as…” gave you a .webp.",
    useCases: [
      {
        tag: "Saved from a site",
        tint: "clay",
        title: "",
        description:
          "Sites send WebP to browsers that support it, so right-click → Save often gives a .webp file.",
      },
      {
        tag: "Editors & slides",
        tint: "teal",
        title: "",
        description:
          "Older editors and office apps that won't import WebP open PNG without complaint.",
      },
      {
        tag: "Transparent logos",
        tint: "sage",
        title: "",
        description:
          "A WebP logo with a transparent background stays transparent as PNG — unlike JPG.",
      },
      {
        tag: "Edit without loss",
        tint: "rose",
        title: "",
        description:
          "Make changes on a lossless PNG and only compress again when you're done.",
      },
    ],
    faqs: [
      {
        question: "Is transparency kept?",
        answer:
          "Yes. Transparent and semi-transparent areas in the WebP are carried into the PNG exactly.",
      },
      {
        question: "What happens to animated WebP?",
        answer:
          "Only the first frame is converted, so you get a still PNG. There's no animated output.",
      },
      {
        question: "Why is the PNG bigger than the WebP?",
        answer:
          "WebP is usually lossy and very efficient; PNG is lossless. Even after optimising with oxipng, the PNG is often a few times larger. Both sizes are shown for each file.",
      },
      {
        question: "Does PNG restore the quality WebP lost?",
        answer:
          "No. The PNG is an exact copy of the WebP's pixels. It just stops any further loss.",
      },
      {
        question: "Why do websites give me WebP files?",
        answer:
          "WebP makes pages load faster, so many sites and CDNs serve it to any browser that supports it — even if the original upload was a JPG or PNG.",
      },
      {
        question: "Is the image uploaded to convert it?",
        answer:
          "No. The WebP is decoded and the PNG written on your device. Convert many at once and grab them as a ZIP.",
      },
    ],
    relatedSlugs: ["png-to-webp", "webp-to-jpg", "avif-to-png", "image-compressor", "image-converter"],
  },

  "webp-to-jpg": {
    intro:
      "Convert WebP to JPG (JPEG) when an upload form, marketplace, older CMS or email recipient won't take WebP. JPEG is the most widely accepted image format there is, so the converted file will go wherever you need it. Transparent areas become white and animated WebPs give their first frame. Expect the JPG to be a bit larger than the WebP. It all runs in your browser with MozJPEG — nothing is uploaded.",
    usesTitle: "When WebP gets rejected",
    usesNote: "“File type not allowed” — the usual culprits.",
    useCases: [
      {
        tag: "Upload forms",
        tint: "clay",
        title: "",
        description:
          "Applications, marketplaces, ticketing and HR systems that list “JPG, PNG” and nothing else.",
      },
      {
        tag: "Older CMS",
        tint: "teal",
        title: "",
        description:
          "Outdated WordPress installs and plugins, and some site builders, still refuse WebP in the media library.",
      },
      {
        tag: "Email & sharing",
        tint: "sage",
        title: "",
        description:
          "Recipients on older phones, PCs or mail apps see a JPG fine, but may not open a WebP.",
      },
      {
        tag: "Printing",
        tint: "rose",
        title: "",
        description:
          "Photo kiosks and print services that expect JPEG.",
      },
    ],
    faqs: [
      {
        question: "Why is the JPG bigger than the WebP?",
        answer:
          "WebP compresses more efficiently than JPEG, so the same image needs more bytes as a JPG. We show the real before and after size for each file instead of hiding the growth.",
      },
      {
        question: "What happens to a transparent background?",
        answer:
          "JPG can't be transparent, so those areas are filled with white. If you need transparency, convert WebP to PNG instead.",
      },
      {
        question: "Can I convert an animated WebP?",
        answer:
          "You'll get its first frame as a still JPG. Animated output isn't supported.",
      },
      {
        question: "Will quality drop?",
        answer:
          "Re-encoding to JPEG adds a small amount of loss. High is enough for most uses; choose Best if the image will be printed or edited further.",
      },
      {
        question: "JPG or JPEG — which do I need?",
        answer:
          "They're the same format. If a form asks for JPEG, a .jpg file is exactly that.",
      },
      {
        question: "Is my image sent to a server?",
        answer:
          "No. Conversion happens in this tab, and you can convert as many WebPs as you like, then download them together as a ZIP.",
      },
    ],
    relatedSlugs: ["jpg-to-webp", "webp-to-png", "avif-to-jpg", "image-compressor", "image-converter"],
  },

  "avif-to-png": {
    intro:
      "Convert AVIF to PNG to open, edit or reuse an AVIF image in software that doesn't support it yet — many image editors, office apps and design tools still don't. PNG keeps transparent backgrounds and is lossless, so nothing more is lost as you work on it. Expect the PNG to be much larger than the AVIF. Decoding and encoding run in your browser; nothing is uploaded.",
    usesTitle: "Why AVIF → PNG",
    usesNote: "AVIF is great on the web, less so everywhere else.",
    useCases: [
      {
        tag: "Won't open",
        tint: "clay",
        title: "",
        description:
          "An AVIF downloaded from a site or CDN that your editor or viewer can't read.",
      },
      {
        tag: "Design work",
        tint: "teal",
        title: "",
        description:
          "Bring AVIF assets back into Figma, slides or docs as PNG, transparency intact.",
      },
      {
        tag: "Lossless master",
        tint: "sage",
        title: "",
        description:
          "Edit a PNG copy, then export to AVIF or WebP again once — not after every change.",
      },
    ],
    faqs: [
      {
        question: "Is transparency preserved?",
        answer:
          "Yes. AVIF and PNG both support it, so transparent and semi-transparent pixels carry over exactly.",
      },
      {
        question: "Why is the PNG so much larger?",
        answer:
          "AVIF is one of the most efficient lossy formats; PNG is lossless. Even with oxipng optimisation the PNG is often many times bigger — both sizes are shown for each file.",
      },
      {
        question: "Will colours look the same?",
        answer:
          "Yes. The colour profile is kept where PNG can carry it, and wide-gamut images are converted to sRGB when needed so colours don't shift. If a profile can't be kept, you'll see a warning.",
      },
      {
        question: "Does PNG bring back detail AVIF removed?",
        answer:
          "No. You get an exact copy of the AVIF's pixels, preserved without further loss.",
      },
      {
        question: "Why do I keep getting AVIF files?",
        answer:
          "Many websites and image CDNs now serve AVIF to browsers that support it, because it's so small. Saving the image gives you that file.",
      },
      {
        question: "Are my files uploaded?",
        answer:
          "No. Everything happens on your device. Drop in several AVIFs and download the PNGs one by one or as a ZIP.",
      },
    ],
    relatedSlugs: ["png-to-avif", "avif-to-jpg", "webp-to-png", "image-compressor", "image-converter"],
  },

  "avif-to-jpg": {
    intro:
      "Convert AVIF to JPG (JPEG) when you need to share, upload or print an image somewhere AVIF isn't accepted. JPEG opens on every phone, PC, mail app and upload form, at the cost of a larger file. Transparent areas are filled with white, and wide-gamut colour is converted to sRGB when needed so the photo looks the same. It runs in your browser with MozJPEG; nothing is uploaded.",
    usesTitle: "Where AVIF falls short",
    usesNote: "JPEG still goes everywhere.",
    useCases: [
      {
        tag: "Email",
        tint: "clay",
        title: "",
        description:
          "Most email clients can't show AVIF. Attach or embed a JPG and everyone sees the image.",
      },
      {
        tag: "Upload forms",
        tint: "teal",
        title: "",
        description:
          "Profile photos, listings and document uploads that accept only JPG or PNG.",
      },
      {
        tag: "Older software",
        tint: "sage",
        title: "",
        description:
          "Photo viewers, office apps and editors that predate AVIF open JPEG instantly.",
      },
      {
        tag: "Print",
        tint: "rose",
        title: "",
        description:
          "Print shops and kiosks expect JPEG. Use Best quality for prints.",
      },
    ],
    faqs: [
      {
        question: "Why is the JPG bigger than the AVIF?",
        answer:
          "AVIF needs far fewer bytes than JPEG for the same picture. Growing two or three times isn't unusual — the real sizes are shown for each file.",
      },
      {
        question: "What happens to transparency?",
        answer:
          "JPG doesn't support it, so transparent areas become white. Convert AVIF to PNG instead if you need to keep it.",
      },
      {
        question: "Will the colours shift?",
        answer:
          "They shouldn't. Colour profiles are kept where JPEG supports them, and wide-gamut AVIFs are converted to sRGB when needed. You'll get a warning if a profile couldn't be kept.",
      },
      {
        question: "Which quality should I choose?",
        answer:
          "High for sharing and uploads, Best for printing or further editing, Smaller when a form has a tight size limit.",
      },
      {
        question: "Is a JPEG the same as a JPG?",
        answer:
          "Yes — two names for one format. A form asking for JPEG will accept the .jpg you get here.",
      },
      {
        question: "Does the image leave my computer?",
        answer:
          "No. It's converted in your browser. Batch as many AVIFs as you need and download a ZIP.",
      },
    ],
    relatedSlugs: ["jpg-to-avif", "avif-to-png", "webp-to-jpg", "image-compressor", "image-converter"],
  },

  "heic-to-jpg": {
    intro:
      "Convert iPhone HEIC photos to JPG (JPEG) so they open on Windows, attach to email and pass upload forms that reject HEIC. Photos come out upright, iPhone Display P3 colour is handled so it doesn't shift, and GPS location isn't copied into the JPG. HEIC is decoded with libheif and written with MozJPEG, entirely in your browser — your photos are never uploaded.",
    usesTitle: "Why HEIC needs converting",
    usesNote: "iPhones save HEIC by default; much of the world wants JPEG.",
    useCases: [
      {
        tag: "Forms & portals",
        tint: "clay",
        title: "",
        description:
          "Visa, job, school and insurance uploads that accept JPG and PNG but not HEIC.",
      },
      {
        tag: "Windows PCs",
        tint: "teal",
        title: "",
        description:
          "Windows often can't open HEIC without an extra codec. JPG opens in Photos, Office and everything else.",
      },
      {
        tag: "Email & sharing",
        tint: "sage",
        title: "",
        description:
          "Send photos to Android and PC users without them seeing an unknown file.",
      },
      {
        tag: "Private by default",
        tint: "rose",
        title: "",
        description:
          "Location and camera details stay off the JPG, and the photo never leaves your device.",
      },
    ],
    faqs: [
      {
        question: "Why does my iPhone save HEIC?",
        answer:
          "With the camera's “High Efficiency” setting (the default), iPhones save HEIC because it's about half the size of a JPEG. To shoot JPEG instead, choose “Most Compatible” in Settings → Camera → Formats.",
      },
      {
        question: "Will the JPG be bigger than the HEIC?",
        answer:
          "Usually, yes — HEIC is more efficient than JPEG. You'll see each photo's size before and after. Use Smaller if a form has a tight limit.",
      },
      {
        question: "Is the GPS location removed?",
        answer:
          "Yes. Location, camera details and other metadata aren't copied to the JPG — including the date taken, so keep the originals if your photo library relies on it.",
      },
      {
        question: "Why were some photos sideways in other converters?",
        answer:
          "iPhones store an orientation tag rather than rotating the pixels. We apply it, so portrait photos come out upright.",
      },
      {
        question: "What about Live Photos?",
        answer:
          "You get the still photo. The motion part of a Live Photo is a separate video file and isn't involved.",
      },
      {
        question: "Can I convert my whole camera roll export?",
        answer:
          "Yes. Drop in as many HEIC files as you like and download them as a ZIP. There's no count limit; very large batches are limited only by your device's memory.",
      },
      {
        question: "Can I convert JPG to HEIC?",
        answer:
          "No — HEIC can be opened here but not created. JPG, PNG, WebP and AVIF are the output formats.",
      },
    ],
    relatedSlugs: ["heic-to-png", "image-to-pdf", "jpg-to-webp", "image-compressor", "image-converter"],
  },

  "heic-to-png": {
    intro:
      "Convert iPhone HEIC photos to PNG when you want a lossless copy to edit, retouch or hand to a designer without adding JPEG compression on top. PNG opens in every editor and design tool, and photos come out upright with colours handled correctly. The trade-off is size: a PNG photo is far bigger than the HEIC — for simple sharing, HEIC → JPG is lighter. Everything runs in your browser; nothing is uploaded.",
    usesTitle: "When PNG beats JPG for HEIC",
    usesNote: "Mostly when the photo isn't finished yet.",
    useCases: [
      {
        tag: "Retouching",
        tint: "clay",
        title: "",
        description:
          "Edit from a lossless copy so each save doesn't compress the photo again.",
      },
      {
        tag: "Design hand-off",
        tint: "teal",
        title: "",
        description:
          "Phone photos dropped into Figma, Canva or slides that don't take HEIC.",
      },
      {
        tag: "Cut-outs",
        tint: "sage",
        title: "",
        description:
          "Planning to remove the background in an editor? Start from PNG so the result can be transparent.",
      },
      {
        tag: "Just sharing?",
        tint: "rose",
        title: "",
        description:
          "Use HEIC → JPG instead — a fraction of the size, and fine for email and uploads.",
      },
    ],
    faqs: [
      {
        question: "Why is the PNG so large?",
        answer:
          "HEIC is a very efficient lossy format and PNG is lossless, so a 12-megapixel photo can easily grow to many times the HEIC's size, even after oxipng optimisation. Each file shows its real before and after size.",
      },
      {
        question: "Will the PNG have a transparent background?",
        answer:
          "Not from an iPhone camera photo — those have no transparency, so the PNG is opaque. It gives you a lossless starting point for removing the background in an editor.",
      },
      {
        question: "Are iPhone screenshots HEIC too?",
        answer:
          "No, iPhone screenshots are already saved as PNG. This is for camera photos, which default to HEIC.",
      },
      {
        question: "Do colours stay accurate?",
        answer:
          "Yes. iPhone photos use the wide Display P3 colour space; the profile is kept where PNG supports it, or converted to sRGB when needed, so colours don't shift.",
      },
      {
        question: "Is location data kept?",
        answer:
          "No. GPS location, camera details and the date taken aren't copied to the PNG. The orientation is applied, so photos stay upright.",
      },
      {
        question: "Are my photos uploaded?",
        answer:
          "No. HEIC is decoded with libheif running as WebAssembly in your browser. Convert a batch and download it as a ZIP.",
      },
    ],
    relatedSlugs: ["heic-to-jpg", "image-to-pdf", "jpg-to-png", "image-compressor", "image-converter"],
  },
};
