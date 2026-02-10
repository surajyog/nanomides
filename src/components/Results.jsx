import { useState } from 'react';
import { Download, FileText } from 'lucide-react';

function Results({ reviews, summary }) {
  const [activeTab, setActiveTab] = useState('summary');
  if (!summary || !reviews || reviews.length === 0) return null;

  const handleExportJSON = () => {
    const dataStr = JSON.stringify({ reviews, summary, metadata: { totalReviews: reviews.length, exportedAt: new Date().toISOString() } }, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `review-results-${Date.now()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    const csvHeader = 'Bot ID,Bot Name,Role,Score,Sentiment,Review,Key Points,Suggestions\n';
    const csvRows = reviews.map(r => `${r.botId},"${r.botName}","${r.role}",${r.score},"${r.sentiment}","${r.review.replace(/"/g, '""')}","${r.keyPoints.join('; ')}","${r.suggestions}"`).join('\n');
    const csvContent = csvHeader + csvRows;
    const dataBlob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `review-results-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="step-card">
      <div className="flex items-center justify-between mb-8">
        <div><h2 className="text-2xl font-semibold text-gray-900">Review Results</h2><p className="text-gray-600 mt-1">{reviews.length} reviews collected</p></div>
        <div className="flex gap-3">
          <button onClick={handleExportJSON} className="btn btn-secondary"><Download className="w-4 h-4" />Export JSON</button>
          <button onClick={handleExportCSV} className="btn btn-secondary"><FileText className="w-4 h-4" />Export CSV</button>
        </div>
      </div>
      <div className="p-6 bg-gray-50 rounded-md border border-gray-200 mb-8">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">{summary.overallVerdict}</h3>
        <div className="grid grid-cols-3 gap-4 text-sm">
          <div><span className="text-gray-600">Average Score:</span> <span className="font-semibold text-gray-900">{summary.averageScore}/10</span></div>
          <div><span className="text-gray-600">Positive:</span> <span className="font-semibold text-gray-900">{summary.sentiment.positive || 0}</span></div>
          <div><span className="text-gray-600">Negative:</span> <span className="font-semibold text-gray-900">{summary.sentiment.negative || 0}</span></div>
        </div>
      </div>
      <div className="border-b border-gray-200 mb-6">
        <div className="flex gap-6">
          <button onClick={() => setActiveTab('summary')} className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'summary' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>Summary</button>
          <button onClick={() => setActiveTab('reviews')} className={`pb-3 px-1 border-b-2 font-medium text-sm transition-colors ${activeTab === 'reviews' ? 'border-gray-900 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>All Reviews ({reviews.length})</button>
        </div>
      </div>
      {activeTab === 'summary' && (
        <div className="space-y-6">
          <div><h4 className="font-semibold text-gray-900 mb-3">Strengths</h4><ul className="space-y-2">{summary.strengths.map((s, i) => (<li key={i} className="text-gray-700 text-sm">• {s}</li>))}</ul></div>
          <div><h4 className="font-semibold text-gray-900 mb-3">Weaknesses</h4><ul className="space-y-2">{summary.weaknesses.map((w, i) => (<li key={i} className="text-gray-700 text-sm">• {w}</li>))}</ul></div>
          <div><h4 className="font-semibold text-gray-900 mb-3">Suggestions</h4><ul className="space-y-2">{summary.suggestions.map((s, i) => (<li key={i} className="text-gray-700 text-sm">• {s}</li>))}</ul></div>
          <div><h4 className="font-semibold text-gray-900 mb-3">Next Steps</h4><ul className="space-y-2">{summary.nextSteps.map((n, i) => (<li key={i} className="text-gray-700 text-sm">• {n}</li>))}</ul></div>
        </div>
      )}
      {activeTab === 'reviews' && (
        <div className="space-y-4 max-h-[600px] overflow-y-auto">
          {reviews.map((review, i) => (
            <div key={i} className="p-4 bg-gray-50 rounded-md border border-gray-200">
              <div className="flex items-center justify-between mb-2">
                <div><span className="font-medium text-gray-900">{review.botName}</span> <span className="text-gray-500 text-sm">({review.role})</span></div>
                <div className="flex items-center gap-2"><span className="px-2 py-1 bg-gray-900 text-white text-xs font-semibold rounded">{review.score}/10</span><span className={`px-2 py-1 text-xs font-medium rounded ${review.sentiment === 'positive' ? 'bg-green-100 text-green-800' : review.sentiment === 'negative' ? 'bg-red-100 text-red-800' : 'bg-gray-100 text-gray-800'}`}>{review.sentiment}</span></div>
              </div>
              <p className="text-gray-700 text-sm mb-2">{review.review}</p>
              <p className="text-gray-600 text-xs"><strong>Key Points:</strong> {review.keyPoints.join(', ')}</p>
              <p className="text-gray-600 text-xs"><strong>Suggestion:</strong> {review.suggestions}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Results;
