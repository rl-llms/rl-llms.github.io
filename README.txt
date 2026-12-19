Field notes on RL for LLMs
==========================

Open index.html in a browser. Everything works offline: maths (KaTeX), fonts and
all interactive demos are bundled in assets/.

What is inside
  Before RL     a three-post primer (Part 0) and thirteen posts on how language
                models work (Parts A to D, L01 to L13): tokenisation, embeddings,
                attention, heads, positions, RoPE, the transformer block,
                architectures, scale, inference, long context, pretraining and
                fine-tuning.
  RL for LLMs   thirty posts (Parts 1 to 6): from the policy gradient through
                RLHF, DPO, verifiable rewards and GRPO to reward design, agents,
                engineering and evaluation, ending with a playbook.
  Interpretability
                posts on looking inside one model, inside an agent, and inside a
                team of agents. They appear on the index as they are finished.
  Reference     a glossary with notation, and a page comparing the algorithms.

  Each post has the intuition, the maths, worked examples, runnable PyTorch code
  with its real output, something to drag or click, questions to check
  yourself, and numbered references. Hover over a citation number to see the
  reference.

Folders
  index.html        the map of all posts
  posts/            one HTML file per post, plus the glossary and algorithms pages
  assets/           shared stylesheet, scripts, fonts, KaTeX, search index
  img/              illustrations, one PNG per post (img/manifest.js lists them)
  tools/            the image generator and the RSS/sitemap builder

Illustrations
  Posts with a PNG in img/ show it; the rest show a hand-coded SVG in the same
  pen-and-wash style. To generate missing images:

      export GEMINI_API_KEY=your-key        # or OPENROUTER_API_KEY=your-key
      python3 tools/generate_images.py

  The script reads img/prompts.json (one prompt per post, all sharing one style
  description), saves img/<slug>.png, and rewrites img/manifest.js. Delete a PNG
  and re-run to regenerate it. Image generation is billed to the key you use.

Feed and sitemap
  RSS and sitemap need the address the site will be served from:

      python3 tools/build_index.py https://example.org/field-notes

Simulations
  Widgets labelled "toy model", "toy numbers" or "illustrative" are simplified
  simulations that show a mechanism. They are not measurements. Code outputs
  are real runs of the 135M-parameter model named in each post.
