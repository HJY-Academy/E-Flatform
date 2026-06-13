import fs from 'fs';
import path from 'path';

// 간단한 마크다운 파서 작성 (외부 의존성 없이 실행 가능하도록 구현)
function parseMarkdown(md) {
  let html = md;

  // HTML 이스케이프 방지 및 안전 처리
  // 코드 블록 임시 보존
  const codeBlocks = [];
  html = html.replace(/```([\s\S]*?)```/g, (match, code) => {
    const id = `__CODE_BLOCK_${codeBlocks.length}__`;
    codeBlocks.push(code.trim());
    return id;
  });

  // 줄바꿈 처리 및 문단 처리 전 기본 이스케이프
  html = html
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // 코드 블록 복원 및 포맷팅
  codeBlocks.forEach((code, idx) => {
    const escapedCode = code
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    html = html.replace(`__CODE_BLOCK_${idx}__`, `<pre><code>${escapedCode}</code></pre>`);
  });

  // 헤더 변환 (H1 ~ H6)
  html = html.replace(/^# (.*?)$/gm, '<h1>$1</h1>');
  html = html.replace(/^## (.*?)$/gm, '<h2>$1</h2>');
  html = html.replace(/^### (.*?)$/gm, '<h3>$1</h3>');
  html = html.replace(/^#### (.*?)$/gm, '<h4>$1</h4>');

  // Alert Blocks (GitHub Style)
  // &gt; [!NOTE] -> <div class="alert alert-note">
  html = html.replace(/^&gt;\s*\[!NOTE\]\s*\n([\s\S]*?)(?=\n\n|\n[^\s&gt;]|$)/gm, (match, content) => {
    const cleanContent = content.replace(/^&gt;\s?/gm, '').trim();
    return `<div class="alert alert-note"><strong>📢 안내:</strong><p>${cleanContent}</p></div>`;
  });
  html = html.replace(/^&gt;\s*\[!TIP\]\s*\n([\s\S]*?)(?=\n\n|\n[^\s&gt;]|$)/gm, (match, content) => {
    const cleanContent = content.replace(/^&gt;\s?/gm, '').trim();
    return `<div class="alert alert-tip"><strong>💡 팁:</strong><p>${cleanContent}</p></div>`;
  });
  html = html.replace(/^&gt;\s*\[!IMPORTANT\]\s*\n([\s\S]*?)(?=\n\n|\n[^\s&gt;]|$)/gm, (match, content) => {
    const cleanContent = content.replace(/^&gt;\s?/gm, '').trim();
    return `<div class="alert alert-important"><strong>⚠️ 중요:</strong><p>${cleanContent}</p></div>`;
  });

  // 일반 인용구 처리
  html = html.replace(/^&gt;\s*(.*?)$/gm, '<blockquote>$1</blockquote>');

  // 테이블 변환
  // 아주 심플한 테이블 파서
  const lines = html.split('\n');
  let inTable = false;
  let tableRows = [];
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('|') && line.endsWith('|')) {
      if (!inTable) {
        inTable = true;
        tableRows = [];
      }
      tableRows.push(line);
      lines[i] = ''; // 원본 줄 제거
    } else {
      if (inTable) {
        // 테이블 렌더링
        let tableHtml = '<table>';
        tableRows.forEach((row, idx) => {
          const cols = row.split('|').map(c => c.trim()).filter((c, cellIdx) => cellIdx > 0 && cellIdx < row.split('|').length - 1);
          if (idx === 0) {
            tableHtml += '<thead><tr>' + cols.map(c => `<th>${c}</th>`).join('') + '</tr></thead><tbody>';
          } else if (idx === 1 && cols.every(c => c.startsWith(':') || c.startsWith('-'))) {
            // 구분선 줄은 건너뜀
          } else {
            tableHtml += '<tr>' + cols.map(c => `<td>${c}</td>`).join('') + '</tr>';
          }
        });
        tableHtml += '</tbody></table>';
        lines[i - 1] = tableHtml; // 이전 빈 줄 자리에 테이블 삽입
        inTable = false;
      }
    }
  }
  html = lines.join('\n');

  // 리스트 변환 (Unordered List)
  html = html.replace(/^\s*-\s*(.*?)$/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
  // 중복으로 래핑되는 ul 태그 제거/정리
  html = html.replace(/<\/ul>\s*<ul>/g, '');

  // 굵은 글씨 및 인라인 코드
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/`(.*?)`/g, '<code>$1</code>');

  // 문단 나누기 (간단히 처리)
  html = html.split('\n\n').map(p => {
    if (p.trim().startsWith('<h') || p.trim().startsWith('<ul') || p.trim().startsWith('<div') || p.trim().startsWith('<table') || p.trim().startsWith('<pre') || p.trim().startsWith('<blockquote')) {
      return p;
    }
    return `<p>${p.replace(/\n/g, '<br>')}</p>`;
  }).join('\n\n');

  return html;
}

const template = (title, content) => `
<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Noto+Sans+KR:wght@400;500;700&display=swap');
    
    body {
      font-family: 'Inter', 'Noto Sans KR', sans-serif;
      line-height: 1.6;
      color: #334155;
      max-width: 800px;
      margin: 0 auto;
      padding: 40px 20px;
      background-color: #f8fafc;
    }
    
    .print-container {
      background: #ffffff;
      padding: 40px;
      border-radius: 12px;
      box-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
      border: 1px solid #e2e8f0;
    }
    
    .no-print-zone {
      margin-bottom: 20px;
      display: flex;
      justify-content: flex-end;
    }
    
    .btn-print {
      background-color: #0f172a;
      color: white;
      border: none;
      padding: 10px 20px;
      font-size: 14px;
      font-weight: 600;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 8px;
      transition: background-color 0.2s;
    }
    
    .btn-print:hover {
      background-color: #1e293b;
    }
    
    h1 {
      font-size: 28px;
      color: #0f172a;
      border-bottom: 2px solid #e2e8f0;
      padding-bottom: 12px;
      margin-top: 0;
    }
    
    h2 {
      font-size: 20px;
      color: #1e293b;
      margin-top: 30px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 8px;
    }
    
    h3 {
      font-size: 16px;
      color: #334155;
      margin-top: 20px;
    }
    
    p {
      margin-bottom: 16px;
    }
    
    ul {
      padding-left: 20px;
      margin-bottom: 16px;
    }
    
    li {
      margin-bottom: 6px;
    }
    
    code {
      background-color: #f1f5f9;
      padding: 2px 6px;
      border-radius: 4px;
      font-family: monospace;
      font-size: 13px;
      color: #0f172a;
    }
    
    pre {
      background-color: #0f172a;
      color: #f8fafc;
      padding: 16px;
      border-radius: 8px;
      overflow-x: auto;
      margin-bottom: 20px;
    }
    
    pre code {
      background-color: transparent;
      color: inherit;
      padding: 0;
    }
    
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 20px 0;
    }
    
    th, td {
      border: 1px solid #e2e8f0;
      padding: 10px 12px;
      text-align: left;
    }
    
    th {
      background-color: #f1f5f9;
      color: #0f172a;
      font-weight: 600;
    }
    
    /* Alerts styling */
    .alert {
      padding: 16px;
      border-radius: 8px;
      margin: 20px 0;
      border-left: 4px solid;
    }
    
    .alert-note {
      background-color: #eff6ff;
      border-left-color: #3b82f6;
      color: #1e3a8a;
    }
    
    .alert-tip {
      background-color: #f0fdf4;
      border-left-color: #22c55e;
      color: #14532d;
    }
    
    .alert-important {
      background-color: #fffbeb;
      border-left-color: #f59e0b;
      color: #78350f;
    }
    
    blockquote {
      border-left: 4px solid #cbd5e1;
      padding-left: 16px;
      margin-left: 0;
      color: #64748b;
      font-style: italic;
    }
    
    @media print {
      body {
        background-color: #ffffff;
        padding: 0;
        color: #000000;
      }
      .print-container {
        border: none;
        box-shadow: none;
        padding: 0;
      }
      .no-print-zone {
        display: none !important;
      }
      h1, h2 {
        page-break-after: avoid;
      }
      tr, pre, blockquote, .alert {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <div class="no-print-zone">
    <button class="btn-print" onclick="window.print()">🖨️ 인쇄하기</button>
  </div>
  <div class="print-container">
    ${content}
  </div>
</body>
</html>
`;

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("사용법: node scripts/md2print.mjs <마크다운 파일 경로>");
    process.exit(1);
  }

  const filePath = path.resolve(args[0]);
  if (!fs.existsSync(filePath)) {
    console.error(`파일을 찾을 수 없습니다: ${filePath}`);
    process.exit(1);
  }

  const mdContent = fs.readFileSync(filePath, 'utf-8');
  const parsedHtml = parseMarkdown(mdContent);
  const title = path.basename(filePath, '.md');
  const fullHtml = template(title, parsedHtml);

  // output 디렉토리 생성 (public/docs)
  const outputDir = path.resolve('public/docs');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputFilePath = path.join(outputDir, `${title}.html`);
  fs.writeFileSync(outputFilePath, fullHtml, 'utf-8');
  console.log(`성공적으로 변환되었습니다: ${outputFilePath}`);
}

main();
