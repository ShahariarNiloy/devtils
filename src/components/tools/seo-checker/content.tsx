import type { ToolContentProps } from "@/components/shared/tool-content";

export const seoData = {
  intro:
    "Check any public page the way a search engine sees it. Enter a URL and the SEO checker fetches the page and its robots.txt, gives it a score out of 100, and lists what to fix first. It tells you whether the page can be indexed and, if not, exactly why: a noindex tag, an X-Robots-Tag header, a robots.txt rule, an error status. It checks the title and description as Google shows them, the canonical URL, redirects, Open Graph and X cards with the real share image, structured data and Google's required fields, hreflang, word count and heading outline, internal and external links, image alt text and sizes, page weight, compression and render-blocking scripts, https and mixed content, which AI crawlers robots.txt lets in, whether every form of the address (http, https, www) redirects to one, whether the page is in the sitemap, broken links, and Core Web Vitals from real Chrome users through Google PageSpeed Insights. Every issue explains why it matters and how to fix it, with code to copy. For staging or private pages, paste the source instead: your HTML stays in your browser; the previews load the page's images from their hosts.",
  usesTitle: "What it catches",
  usesNote: "The mistakes that quietly cost traffic.",
  useCases: [
    { tag: "Not indexed", tint: "clay", title: "", description: "A leftover noindex, an X-Robots-Tag header or a robots.txt rule that hides the page from search." },
    { tag: "Wrong canonical", tint: "teal", title: "", description: "A canonical that points at another page, is relative, or is declared twice." },
    { tag: "Bad share cards", tint: "sage", title: "", description: "Missing og:image, an image that 404s, or one that's too small or the wrong shape." },
    { tag: "Broken data", tint: "rose", title: "", description: "JSON-LD that doesn't parse, so search engines ignore it — and the rich result never shows." },
    { tag: "Invisible content", tint: "clay", title: "", description: "Text that only appears after JavaScript runs, so most crawlers and AI tools see an empty page." },
    { tag: "AI search", tint: "teal", title: "", description: "A robots.txt rule that stops ChatGPT search, Perplexity or Claude from reading and citing the page." },
  ],
  faqs: [
    {
      question: "Is the page I check sent to your server?",
      answer:
        "The URL is. A browser can't read another site's HTML (CORS blocks it), so our server fetches the public page for you, like a search engine would — plus its robots.txt, the headers of its share image and favicon, the site's home page typed with http/https and with/without www, its sitemap and its llms.txt — and sends back what it got. Check links fetches the headers of up to 40 links on the page. Only the URL is sent; nothing is stored or logged. Core Web Vitals is different: when you press Measure, your browser sends the URL straight to Google PageSpeed Insights. To check a page without that, use Paste source: your HTML stays in your browser; the previews load the page's images from their hosts.",
    },
    {
      question: "Can it check pages behind a login or on my local network?",
      answer:
        "No. The fetcher only reaches public pages on the standard web ports and refuses private and internal addresses. For staging, localhost or logged-in pages, open View Source, copy it, and use Paste source.",
    },
    {
      question: "Why does it say my page isn't indexable?",
      answer:
        "Because something tells search engines to stay away: a noindex robots meta tag, an X-Robots-Tag: noindex response header, a robots.txt rule that blocks Googlebot from the path, or an error status. The banner names each one; fixing all of them is required.",
    },
    {
      question: "Why check the images from the server too?",
      answer:
        "Your browser can show an image but can't see what crawlers see: its real file size, its content type, or whether robots.txt blocks the crawler that fetches it. The checker asks the server for just the headers, then flags share images over 5 MB (X won't show them), \"images\" that are really error pages, and favicons Google's image crawler isn't allowed to fetch.",
    },
    {
      question: "How is the score worked out?",
      answer:
        "It starts at 100 and each problem costs points: errors more than warnings, and more when they matter more. A noindex tag costs 18 points, a missing meta description 4, a short title 2. A page search engines can't index scores at most 35. Passed checks, notes and checks that couldn't run cost nothing, so a pasted page without a URL gets a partial score.",
    },
    {
      question: "Where do the Core Web Vitals come from?",
      answer:
        "From Google PageSpeed Insights, called from your browser when you press Measure. It returns two things: real-visitor data from Chrome users over the last 28 days (LCP, INP and CLS at the 75th percentile, for the page or, if it has too little traffic, the whole site) and a lab test on a simulated phone or desktop. Google ranks on the real-visitor numbers; the lab test helps find the cause.",
    },
    {
      question: "Why does it check AI crawlers?",
      answer:
        "AI search tools like ChatGPT search, Perplexity and Claude only cite pages their crawlers may read. The checker tests the site's robots.txt for each crawler: blocking the search ones is flagged, while blocking model-training crawlers like GPTBot or Google-Extended is shown as your choice, since it doesn't affect search.",
    },
    {
      question: "Does it run JavaScript?",
      answer:
        "No. It reads the HTML the server sends, the way crawlers read it first. If your title, canonical or meta tags only appear after JavaScript runs, the checker will report them missing — and some crawlers will miss them too.",
    },
    {
      question: "How accurate is the Google preview?",
      answer:
        "Titles and descriptions are measured in pixels with the fonts Google uses and cut where Google cuts them. Google can still rewrite either one, so treat it as what your page asks for, not a guarantee.",
    },
  ],
  relatedSlugs: ["meta-preview", "open-graph-generator", "canonical-generator", "robots-txt-generator"],
} satisfies ToolContentProps;
