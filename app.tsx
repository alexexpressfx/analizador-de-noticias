
import React, { useState, useRef, useCallback } from 'react';
import { marked } from 'marked';

// Helper to convert a file to a base64 string
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = (error) => reject(error);
  });
};

const App: React.FC = () => {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && file.type.startsWith('image/')) {
      try {
        const base64 = await fileToBase64(file);
        setImageSrc(URL.createObjectURL(file));
        setBase64Image(base64);
        setResult(null);
        setError(null);
      } catch (err) {
        setError('Error reading file. Please try again.');
        console.error(err);
      }
    } else {
        setError('Please select a valid image file.');
    }
  };
  
  const openCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setIsCameraOpen(true);
      // Use a timeout to ensure the video ref is ready
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 0);
    } catch (err) {
      setError("Could not access camera. Please check browser permissions.");
      console.error("Camera access error:", err);
    }
  }, []);

  const takePicture = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      canvas.getContext('2d')?.drawImage(videoRef.current, 0, 0);
      const dataUrl = canvas.toDataURL('image/jpeg');
      setImageSrc(dataUrl);
      setBase64Image(dataUrl.split(',')[1]);
      closeCamera();
    }
  };

  const closeCamera = () => {
    if (videoRef.current?.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
    }
    setIsCameraOpen(false);
  };
  
  const handleAnalyze = async () => {
    if (!base64Image) {
      setError('Please provide an image first.');
      return;
    }
    setIsLoading(true);
    setError(null);
    setResult(null);
    try {
      // We call our own serverless function endpoint
      const response = await fetch('/.netlify/functions/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ image: base64Image }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Request failed with status ${response.status}`);
      }
      
      const data = await response.json();
      const html = await marked(data.analysis);
      setResult(html);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An unknown error occurred.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };
  
  const parsedResult = { __html: result || '' };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-300 flex flex-col items-center p-4 sm:p-6 md:p-8">
      <div className="w-full max-w-4xl">
        <header className="text-center mb-8">
          <h1 className="text-4xl font-bold text-white">AI Trading News Analyzer</h1>
          <p className="text-lg text-gray-400 mt-2">Upload a calendar screenshot to get your safe trading schedule.</p>
        </header>

        <main className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Left Column: Uploader */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 shadow-2xl p-6">
            <h2 className="text-xl font-semibold text-white mb-4">1. Provide Calendar Image</h2>
            
            {isCameraOpen ? (
              <div className="mb-4 relative">
                 <video ref={videoRef} autoPlay playsInline className="w-full h-auto rounded-lg border-2 border-gray-600 aspect-video"></video>
                 <div className="absolute bottom-4 left-0 right-0 flex justify-center space-x-4">
                     <button onClick={takePicture} title="Take Picture" className="bg-blue-600 hover:bg-blue-700 text-white p-3 rounded-full shadow-lg transition-transform hover:scale-110">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                     </button>
                     <button onClick={closeCamera} title="Close Camera" className="bg-red-600 hover:bg-red-700 text-white p-3 rounded-full shadow-lg transition-transform hover:scale-110">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                     </button>
                 </div>
              </div>
            ) : imageSrc ? (
              <div className="mb-4">
                <img src={imageSrc} alt="Calendar preview" className="w-full h-auto rounded-lg border-2 border-blue-500" />
              </div>
            ) : (
               <div className="mb-4 flex items-center justify-center w-full h-48 bg-gray-900/50 border-2 border-dashed border-gray-600 rounded-lg">
                    <p className="text-gray-500">Image preview will appear here</p>
               </div>
            )}
            
            <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" ref={fileInputRef} />
            <div className="grid grid-cols-2 gap-4 mb-4">
              <button onClick={() => fileInputRef.current?.click()} className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 px-4 rounded-lg transition flex items-center justify-center space-x-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"></path></svg>
                <span>Upload</span>
              </button>
              <button onClick={openCamera} className="bg-gray-700 hover:bg-gray-600 text-white font-bold py-3 px-4 rounded-lg transition flex items-center justify-center space-x-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"></path></svg>
                <span>Camera</span>
              </button>
            </div>
            
            <button onClick={handleAnalyze} disabled={isLoading || !imageSrc} className="w-full flex items-center justify-center bg-blue-600 hover:bg-blue-700 disabled:bg-gray-500 disabled:cursor-not-allowed text-white font-bold py-3 px-4 rounded-lg transition-all text-lg">
              {isLoading ? (
                <>
                  <svg className="animate-spin mr-3 h-5 w-5" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  Analyzing...
                </>
              ) : "2. Analyze Schedule"}
            </button>
          </div>
          
          {/* Right Column: Results */}
          <div className="bg-gray-800 rounded-xl border border-gray-700 shadow-2xl p-6">
            <h2 className="text-xl font-semibold text-white mb-4">3. Trading Schedule</h2>
            {error && <div className="bg-red-500/20 border border-red-500 text-red-300 p-3 rounded-lg"><p>{error}</p></div>}
            
            {isLoading && (
              <div className="flex flex-col items-center justify-center h-full min-h-[200px]">
                <svg className="animate-spin h-10 w-10 text-blue-400" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                <p className="mt-4 text-gray-400">AI is analyzing the calendar...</p>
              </div>
            )}
            
            {result && !isLoading && (
              <div className="prose prose-invert max-w-none markdown-content" dangerouslySetInnerHTML={parsedResult} />
            )}
             
            {!result && !isLoading && !error && (
              <div className="flex items-center justify-center h-full min-h-[200px] text-center text-gray-500">
                <p>Your bot's safe operating schedule will appear here.</p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;