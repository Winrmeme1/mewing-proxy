const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { JSDOM } = require('jsdom');

const app = express();
const PORT = process.env.PORT || 10000;

// Enable CORS for all origins (so Google Sites can access it)
app.use(cors({
  origin: '*',
  credentials: true
}));

app.use(express.json());
app.use(express.static('public'));

// Health check endpoint
app.get('/', (req, res) => {
  res.send(`
    <html>
      <head>
        <title>Mewing Proxy Server</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            background: #0a0a0a;
            color: #fff;
            display: flex;
            justify-content: center;
            align-items: center;
            height: 100vh;
            margin: 0;
          }
          .container {
            text-align: center;
          }
          h1 {
            color: #00d4ff;
            font-size: 48px;
          }
          p {
            color: #aaa;
            font-size: 18px;
          }
          .status {
            background: #00d4ff;
            color: #000;
            padding: 10px 20px;
            border-radius: 8px;
            display: inline-block;
            margin-top: 20px;
            font-weight: bold;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <h1>🚀 Mewing Proxy Server</h1>
          <p>Server is running successfully!</p>
          <div class="status">✓ ONLINE</div>
          <p style="margin-top: 30px; font-size: 14px;">
            Made by Winrmeme<br>
            Use this URL in your unblocker frontend
          </p>
        </div>
      </body>
    </html>
  `);
});

// Main proxy endpoint
app.get('/proxy', async (req, res) => {
  try {
    const targetUrl = req.query.url;
    
    if (!targetUrl) {
      return res.status(400).json({ error: 'URL parameter is required' });
    }

    // Fetch the target URL
    const response = await axios.get(targetUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate, br',
        'DNT': '1',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1'
      },
      maxRedirects: 5,
      validateStatus: function (status) {
        return status < 500;
      },
      responseType: 'text'
    });

    let content = response.data;
    const contentType = response.headers['content-type'] || 'text/html';

    // Only process HTML content
    if (contentType.includes('text/html')) {
      const dom = new JSDOM(content);
      const document = dom.window.document;

      const baseUrl = new URL(targetUrl);
      const proxyUrl = `${req.protocol}://${req.get('host')}/proxy?url=`;

      // Rewrite all links
      document.querySelectorAll('a[href]').forEach(link => {
        const href = link.getAttribute('href');
        if (href && !href.startsWith('javascript:') && !href.startsWith('#')) {
          try {
            const absoluteUrl = new URL(href, targetUrl).href;
            link.setAttribute('href', proxyUrl + encodeURIComponent(absoluteUrl));
          } catch (e) {}
        }
      });

      // Rewrite images
      document.querySelectorAll('img[src]').forEach(img => {
        const src = img.getAttribute('src');
        if (src && !src.startsWith('data:')) {
          try {
            const absoluteUrl = new URL(src, targetUrl).href;
            img.setAttribute('src', absoluteUrl);
          } catch (e) {}
        }
      });

      // Rewrite CSS
      document.querySelectorAll('link[rel="stylesheet"]').forEach(link => {
        const href = link.getAttribute('href');
        if (href) {
          try {
            const absoluteUrl = new URL(href, targetUrl).href;
            link.setAttribute('href', absoluteUrl);
          } catch (e) {}
        }
      });

      // Rewrite scripts
      document.querySelectorAll('script[src]').forEach(script => {
        const src = script.getAttribute('src');
        if (src) {
          try {
            const absoluteUrl = new URL(src, targetUrl).href;
            script.setAttribute('src', absoluteUrl);
          } catch (e) {}
        }
      });

      const base = document.createElement('base');
      base.href = baseUrl.origin;
      const head = document.querySelector('head');
      if (head) {
        head.insertBefore(base, head.firstChild);
      }

      content = dom.serialize();
    }

    // Remove headers that prevent iframe embedding
    res.removeHeader('X-Frame-Options');
    res.removeHeader('Content-Security-Policy');
    res.removeHeader('X-Content-Type-Options');
    
    // Set CORS headers
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    
    // Send the content
    res.header('Content-Type', contentType);
    res.send(content);

  } catch (error) {
    console.error('Proxy error:', error.message);
    res.status(500).json({ 
      error: 'Failed to fetch the URL',
      message: error.message,
      url: req.query.url
    });
  }
});

// Handle OPTIONS requests for CORS
app.options('*', cors());

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Mewing Proxy Server running on port ${PORT}`);
  console.log(`📡 Ready to proxy requests!`);
});
