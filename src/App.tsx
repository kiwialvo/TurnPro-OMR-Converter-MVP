import React, { useState, useRef } from 'react';
import { UploadCloud, FileDown, FileMusic, FileText, Loader2, AlertCircle, CheckCircle2, Play, RefreshCw } from 'lucide-react';

export default function App() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'processing' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState<string>('');
  const [xmlData, setXmlData] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      if (droppedFile.type !== 'application/pdf') {
        setStatus('error');
        setMessage('Por favor, selecione um ficheiro PDF válido.');
        return;
      }
      setFile(droppedFile);
      setStatus('idle');
      setMessage('');
      setXmlData(null);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      if (selectedFile.type !== 'application/pdf') {
        setStatus('error');
        setMessage('Por favor, selecione um ficheiro PDF válido.');
        return;
      }
      setFile(selectedFile);
      setStatus('idle');
      setMessage('');
      setXmlData(null);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setStatus('uploading');
    setMessage('A enviar partitura para análise...');
    setXmlData(null);

    const formData = new FormData();
    formData.append('pdf', file);

    try {
      // Small artificial delay for visual feedback on fast networks
      await new Promise(resolve => setTimeout(resolve, 500));
      
      setStatus('processing');
      setMessage('A IA está a analisar notas, compassos e claves. Isto pode demorar alguns minutos dependendo do tamanho da partitura...');

      const response = await fetch('/api/convert', {
        method: 'POST',
        body: formData,
      });

      let data;
      try {
        const text = await response.text();
        data = JSON.parse(text);
      } catch (e) {
        throw new Error('Servidor retornou uma resposta inválida. O ficheiro pode ser demasiado grande.');
      }
      
      if (!response.ok) {
        throw new Error(data.error || 'Ocorreu um erro no servidor.');
      }
      
      if (!data.xml) {
        throw new Error('Formato XML inválido recebido do servidor.');
      }

      setXmlData(data.xml);
      setStatus('success');
      setMessage('Conversão concluída com sucesso!');
    } catch (error: any) {
      console.error(error);
      setStatus('error');
      setMessage(error.message || 'Falha ao processar o ficheiro PDF.');
    }
  };

  const handleDownload = () => {
    if (!xmlData) return;
    
    const blob = new Blob([xmlData], { type: 'application/vnd.recordare.musicxml+xml' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    
    // Create a sensible filename based on the original
    const baseName = file?.name ? file.name.replace(/\.pdf$/i, '') : 'partitura';
    link.download = `${baseName}.musicxml`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const resetState = () => {
    setFile(null);
    setStatus('idle');
    setMessage('');
    setXmlData(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const getProgressWidth = () => {
    switch (status) {
      case 'idle': return '0%';
      case 'uploading': return '30%';
      case 'processing': return '70%'; // Might stay here for a while
      case 'success': return '100%';
      case 'error': return '100%';
      default: return '0%';
    }
  };

  const getProgressColor = () => {
    if (status === 'error') return 'bg-red-600';
    if (status === 'success') return 'bg-green-500';
    return 'bg-gradient-to-r from-indigo-600 via-blue-500 to-indigo-400';
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#0A0A0C] text-slate-300 font-sans selection:bg-indigo-500/30 overflow-x-hidden">
      {/* Header */}
      <nav className="flex items-center justify-between px-8 py-4 border-b border-slate-800 bg-[#0E0E12] shadow-xl">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-indigo-600 rounded flex items-center justify-center">
            <FileMusic className="w-6 h-6 text-white" strokeWidth={2} />
          </div>
          <span className="text-lg font-semibold text-white tracking-tight">
            TurnPro OMR Converter <span className="text-indigo-400 font-mono text-xs ml-2 opacity-60">v1.0-MVP</span>
          </span>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center bg-slate-900 px-3 py-1.5 rounded-full border border-slate-700">
            <div className={`w-2 h-2 rounded-full mr-2 ${status === 'processing' || status === 'uploading' ? 'bg-indigo-500 animate-pulse' : status === 'error' ? 'bg-red-500' : 'bg-green-500'}`}></div>
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
              {status === 'idle' ? 'System Ready' : status === 'error' ? 'Error' : 'Processing'}
            </span>
          </div>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col md:flex-row p-8 gap-8 bg-gradient-to-b from-[#0A0A0C] to-[#111116]">
        
        {/* Left: File Management */}
        <div className="w-full md:w-1/3 flex flex-col space-y-6">
          {!file ? (
            <div 
              className={`bg-slate-900/50 border border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center group cursor-pointer transition-colors h-64 ${isDragging ? 'border-indigo-500 bg-indigo-900/20' : 'border-slate-700 hover:border-indigo-500'}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mb-4 group-hover:bg-indigo-600/20 transition-colors">
                 <UploadCloud className="w-8 h-8 text-slate-500 group-hover:text-indigo-400" strokeWidth={2} />
              </div>
              <h3 className="text-white font-medium">Upload Music PDF</h3>
              <p className="text-xs text-slate-500 mt-2">Clique ou arraste a partitura</p>
              <button 
                type="button"
                className="mt-6 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold rounded-lg transition-colors"
              >
                Select File
              </button>
            </div>
          ) : (
            <div className="bg-slate-900/40 border border-slate-800 rounded-2xl p-6">
              <h4 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4">Active Document</h4>
              <div className="flex items-center p-3 bg-slate-800/50 rounded-xl border border-slate-700">
                <div className="bg-red-500/10 p-2 rounded mr-3">
                  <FileText className="w-5 h-5 text-red-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-slate-200 truncate">{file.name}</div>
                  <div className="text-[10px] text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
                </div>
              </div>
              <button 
                onClick={resetState}
                className="mt-4 w-full px-4 py-2 bg-slate-800/50 hover:bg-slate-800 text-slate-400 text-xs font-semibold rounded-lg transition-colors"
              >
                Remover Documento
              </button>
            </div>
          )}
        </div>

        {/* Right: Processing & Output */}
        <div className="flex-1 flex flex-col">
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-8 flex flex-col h-full min-h-[400px]">
            <div className="flex justify-between items-end mb-6">
              <div>
                <h2 className="text-2xl font-light text-white">Neural Recognition Engine</h2>
                <p className="text-sm text-slate-500 mt-1">Converting visual staves to MusicXML standard</p>
              </div>
              <div className="text-right">
                <span className="text-3xl font-mono text-indigo-400">
                  {status === 'success' ? '100%' : status === 'idle' ? '0%' : status === 'error' ? 'ERR' : '~'}
                </span>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full h-3 bg-slate-800 rounded-full overflow-hidden mb-8 shadow-inner">
              <div 
                className={`h-full ${getProgressColor()} relative transition-all duration-700 ease-out`} 
                style={{ width: getProgressWidth() }}
              >
                {(status === 'processing' || status === 'uploading') && (
                   <div className="absolute inset-0 bg-[linear-gradient(45deg,rgba(255,255,255,0.15)_25%,transparent_25%,transparent_50%,rgba(255,255,255,0.15)_50%,rgba(255,255,255,0.15)_75%,transparent_75%,transparent)] bg-[length:1rem_1rem] animate-[progress_1s_linear_infinite]"></div>
                )}
              </div>
            </div>

            {/* Process Logs / Status */}
            <div className="flex-1 bg-black/40 rounded-xl p-6 font-mono text-xs border border-slate-800 flex flex-col justify-center min-h-[150px]">
              {status === 'idle' && file ? (
                 <div className="text-center text-slate-400">
                   <p className="mb-4">Documento pronto para processamento OMR.</p>
                   <button 
                      onClick={handleUpload}
                      className="px-6 py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-semibold hover:bg-indigo-500 transition-colors inline-flex items-center"
                    >
                      <UploadCloud className="w-4 h-4 mr-2" strokeWidth={2} />
                      Iniciar Extração Neural
                    </button>
                 </div>
              ) : status === 'idle' && !file ? (
                 <div className="text-center text-slate-600">
                   A aguardar ficheiro PDF...
                 </div>
              ) : (
                <div className="space-y-4 max-w-lg mx-auto w-full">
                  <div className="flex items-start space-x-4 text-slate-300">
                      {status === 'processing' || status === 'uploading' ? (
                        <Loader2 className="w-5 h-5 text-indigo-400 animate-spin flex-shrink-0 mt-0.5" />
                      ) : status === 'error' ? (
                        <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                      )}
                      <div>
                        <h3 className="text-sm font-medium text-white">
                          {status === 'uploading' && 'A preparar ficheiro...'}
                          {status === 'processing' && 'A analisar pautas musicais e símbolos...'}
                          {status === 'success' && 'Conversão concluída com sucesso!'}
                          {status === 'error' && 'Falha no processamento'}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">{message}</p>
                      </div>
                  </div>
                </div>
              )}
            </div>

            {/* Action Section */}
            <div className="mt-8 flex items-center justify-between p-6 bg-slate-950/50 border border-slate-800 rounded-xl">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 bg-indigo-500/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <FileDown className="w-6 h-6 text-indigo-400" />
                </div>
                <div>
                  <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Target Format</p>
                  <p className="text-sm text-slate-100 font-semibold">MusicXML (.xml / .musicxml)</p>
                </div>
              </div>
              
              {status === 'success' ? (
                <button 
                  onClick={handleDownload}
                  className="px-6 py-3 bg-indigo-600 text-white font-bold rounded-lg hover:bg-indigo-500 transition-colors flex items-center shadow-lg shadow-indigo-500/20 whitespace-nowrap ml-4"
                >
                  <FileDown className="w-5 h-5 mr-2" />
                  <span>Transferir MusicXML</span>
                </button>
              ) : status === 'error' ? (
                <button 
                  onClick={resetState}
                  className="px-6 py-3 bg-slate-800 text-slate-300 font-bold rounded-lg border border-slate-700 hover:bg-slate-700 flex items-center transition-all whitespace-nowrap ml-4"
                >
                  <span>Tentar Novamente</span>
                </button>
              ) : (
                <button disabled className="px-6 py-3 bg-slate-800 text-slate-500 cursor-not-allowed font-bold rounded-lg border border-slate-700 flex items-center transition-all whitespace-nowrap ml-4">
                  <span>Aguardar Exportação...</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Subfooter / Stats */}
      <footer className="px-8 py-4 bg-[#0A0A0C] border-t border-slate-800 flex flex-col md:flex-row justify-between items-center text-[10px] text-slate-500 font-mono gap-4">
        <div className="flex flex-wrap justify-center gap-4 md:space-x-8">
          <span>ENCODING: UTF-8</span>
          <span>MODEL: GEMINI-FLASH-LATEST</span>
          <span>NOTA: A extração OMR depende da clareza do PDF.</span>
        </div>
        <div>© 2026 AI MUSIC SOLUTIONS | ALPHA VERSION</div>
      </footer>
      
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        accept="application/pdf"
        className="hidden" 
      />
    </div>
  );
}
