import express from 'express';
import multer from 'multer';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import path from 'path';

const app = express();
const PORT = 3000;

// Configure multer to keep files in memory
const upload = multer({ storage: multer.memoryStorage() });

// Initialize Gemini
const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// API endpoint for converting PDF to MusicXML
app.post('/api/convert', upload.single('pdf'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum ficheiro PDF fornecido.' });
    }

    if (req.file.mimetype !== 'application/pdf') {
      return res.status(400).json({ error: 'O ficheiro tem de ser um PDF.' });
    }

    const base64Pdf = req.file.buffer.toString('base64');

    const pdfPart = {
      inlineData: {
        mimeType: 'application/pdf',
        data: base64Pdf,
      },
    };

    const systemInstruction = `És um engenheiro de software especialista em OMR (Optical Music Recognition) e processamento de partituras musicais com inteligência artificial.

# Task
Recebe o documento PDF fornecido pelo utilizador (que contém várias páginas de imagens de partituras musicais). Analisa visualmente todas as notas, compassos, claves, alterações e durações presentes em cada página. De seguida, converte essa informação integralmente para um único ficheiro MusicXML válido e bem estruturado.

# Constraints & Rules
1. Deves garantir que o código MusicXML gerado respeita rigorosamente a especificação oficial do formato.
2. Não omitas compassos; converte a partitura completa do princípio ao fim, independentemente do número de páginas do PDF.
3. Devolve apenas o código XML puro, sem formatação de markdown na resposta (não uses \`\`\`xml ... \`\`\`), apenas o texto cru do XML, para que possa ser guardado num ficheiro imediatamente.`;

    const response = await ai.models.generateContent({
      model: 'gemini-flash-latest',
      contents: [
        pdfPart,
        "Por favor, converte esta partitura em formato PDF para um ficheiro MusicXML válido."
      ],
      config: {
        systemInstruction,
        temperature: 0.2, // Low temperature for more deterministic output
      }
    });

    let xmlData = response.text || '';
    
    // Cleanup any markdown blocks if the model accidentally includes them
    xmlData = xmlData.trim();
    if (xmlData.startsWith('\`\`\`xml')) {
      xmlData = xmlData.substring(6);
    } else if (xmlData.startsWith('\`\`\`')) {
      xmlData = xmlData.substring(3);
    }
    if (xmlData.endsWith('\`\`\`')) {
      xmlData = xmlData.substring(0, xmlData.length - 3);
    }
    xmlData = xmlData.trim();

    res.json({ xml: xmlData });

  } catch (error: any) {
    console.error('Erro na conversão:', error);
    // If the error has a response from Gemini, extract the nested message if possible
    let errorMsg = error.message || 'Ocorreu um erro ao processar o ficheiro PDF.';
    try {
      if (errorMsg.startsWith('{')) {
        const parsed = JSON.parse(errorMsg);
        if (parsed.error && parsed.error.message) {
          errorMsg = parsed.error.message;
        }
      }
    } catch(e) {}
    res.status(500).json({ error: errorMsg });
  }
});

// Global API error handler
app.use('/api', (err: any, req: any, res: any, next: any) => {
  console.error('API Error:', err);
  res.status(500).json({ error: err.message || 'Ocorreu um erro no servidor.' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer();
