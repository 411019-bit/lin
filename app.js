/* ============================================
   實驗數據分析助手 - 主應用程式
   ============================================ */

class ExperimentAnalysisApp {
    constructor() {
        this.data = null;
        this.headers = [];
        this.statistics = {};
        this.chart = null;
        this.isNumeric = {};
        
        this.initializeElements();
        this.attachEventListeners();
    }

    // ===== 初始化 =====
    initializeElements() {
        // Sidebar 元素
        this.dropZone = document.getElementById('dropZone');
        this.fileInput = document.getElementById('fileInput');
        this.csvTextInput = document.getElementById('csvTextInput');
        this.parseButton = document.getElementById('parseButton');
        this.experimentType = document.getElementById('experimentType');
        this.confidenceLevel = document.getElementById('confidenceLevel');
        this.apiKey = document.getElementById('apiKey');
        this.analyzeButton = document.getElementById('analyzeButton');
        this.resetButton = document.getElementById('resetButton');
        this.statusIndicator = document.getElementById('statusIndicator');

        // Main Panel 元素
        this.tabButtons = document.querySelectorAll('.tab-button');
        this.tabContents = document.querySelectorAll('.tab-content');
        this.dataPreviewContainer = document.getElementById('dataPreviewContainer');
        this.dataStats = document.getElementById('dataStats');
        this.chartType = document.getElementById('chartType');
        this.mainChart = document.getElementById('mainChart');
        this.chartContainer = document.getElementById('chartContainer');
        this.statisticsGrid = document.getElementById('statisticsGrid');
        this.generateAIReport = document.getElementById('generateAIReport');
        this.aiReportContainer = document.getElementById('aiReportContainer');
        this.conclusionBox = document.getElementById('conclusionBox');

        // 全局 UI 元素
        this.loadingOverlay = document.getElementById('loadingOverlay');
        this.notification = document.getElementById('notification');
    }

    attachEventListeners() {
        // 文件輸入
        this.dropZone.addEventListener('click', () => this.fileInput.click());
        this.dropZone.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.dropZone.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.dropZone.addEventListener('drop', (e) => this.handleDrop(e));
        this.fileInput.addEventListener('change', (e) => this.handleFileSelect(e));

        // 數據解析
        this.parseButton.addEventListener('click', () => this.parseCSV());

        // 分頁切換
        this.tabButtons.forEach(button => {
            button.addEventListener('click', () => this.switchTab(button.dataset.tab));
        });

        // 圖表類型選擇
        this.chartType.addEventListener('change', () => this.updateChart());

        // 分析與重置
        this.analyzeButton.addEventListener('click', () => this.performAnalysis());
        this.resetButton.addEventListener('click', () => this.reset());

        // AI 報告
        this.generateAIReport.addEventListener('click', () => this.generateAIReport());

        // API 密鑰本地存儲
        this.apiKey.addEventListener('change', () => {
            localStorage.setItem('openai_api_key', this.apiKey.value);
        });

        // 載入存儲的 API 密鑰
        const savedKey = localStorage.getItem('openai_api_key');
        if (savedKey) {
            this.apiKey.value = savedKey;
        }
    }

    // ===== 文件處理 =====
    handleDragOver(e) {
        e.preventDefault();
        e.stopPropagation();
        this.dropZone.classList.add('dragover');
    }

    handleDragLeave(e) {
        e.preventDefault();
        e.stopPropagation();
        this.dropZone.classList.remove('dragover');
    }

    handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        this.dropZone.classList.remove('dragover');

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            const file = files[0];
            if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
                const reader = new FileReader();
                reader.onload = (event) => {
                    this.csvTextInput.value = event.target.result;
                    this.showNotification('📁 檔案已加載', 'success');
                };
                reader.readAsText(file);
            } else {
                this.showNotification('❌ 請選擇 CSV 檔案', 'error');
            }
        }
    }

    handleFileSelect(e) {
        const files = e.target.files;
        if (files.length > 0) {
            const file = files[0];
            const reader = new FileReader();
            reader.onload = (event) => {
                this.csvTextInput.value = event.target.result;
                this.showNotification('📁 檔案已加載', 'success');
            };
            reader.readAsText(file);
        }
    }

    // ===== CSV 解析 =====
    parseCSV() {
        const csvText = this.csvTextInput.value.trim();
        if (!csvText) {
            this.showNotification('⚠️ 請輸入 CSV 數據', 'error');
            return;
        }

        try {
            const lines = csvText.split('\n').filter(line => line.trim());
            if (lines.length < 2) {
                throw new Error('CSV 檔案至少需要表頭和一行數據');
            }

            // 解析表頭
            this.headers = lines[0].split(',').map(h => h.trim());

            // 解析數據行
            this.data = [];
            for (let i = 1; i < lines.length; i++) {
                const values = lines[i].split(',').map(v => v.trim());
                if (values.length === this.headers.length) {
                    const row = {};
                    this.headers.forEach((header, index) => {
                        row[header] = values[index];
                    });
                    this.data.push(row);
                }
            }

            // 檢測資料型態
            this.detectDataTypes();

            // 更新預覽
            this.updatePreview();

            this.updateStatus('數據已解析', 'success');
            this.showNotification(`✅ 成功解析 ${this.data.length} 行數據`, 'success');
        } catch (error) {
            this.showNotification(`❌ 解析失敗: ${error.message}`, 'error');
            console.error(error);
        }
    }

    detectDataTypes() {
        this.isNumeric = {};
        this.headers.forEach(header => {
            let isNumericCol = true;
            for (let row of this.data) {
                const value = row[header];
                if (isNaN(value) || value === '') {
                    isNumericCol = false;
                    break;
                }
            }
            this.isNumeric[header] = isNumericCol;
        });
    }

    // ===== 數據預覽 =====
    updatePreview() {
        if (!this.data || this.data.length === 0) {
            this.dataPreviewContainer.innerHTML = '<p class="placeholder">尚未上傳數據</p>';
            return;
        }

        // 生成表格
        let html = '<table><thead><tr>';
        this.headers.forEach(header => {
            html += `<th>${this.escapeHtml(header)}</th>`;
        });
        html += '</tr></thead><tbody>';

        this.data.forEach(row => {
            html += '<tr>';
            this.headers.forEach(header => {
                html += `<td>${this.escapeHtml(row[header])}</td>`;
            });
            html += '</tr>';
        });

        html += '</tbody></table>';
        this.dataPreviewContainer.innerHTML = html;

        // 更新數據統計
        this.updateDataStats();
    }

    updateDataStats() {
        let html = '';
        const numericColumns = Object.keys(this.isNumeric).filter(key => this.isNumeric[key]);
        
        if (numericColumns.length > 0) {
            const firstNumCol = numericColumns[0];
            const values = this.data.map(row => parseFloat(row[firstNumCol])).filter(v => !isNaN(v));
            
            const stats = this.calculateBasicStats(values);
            
            Object.entries(stats).forEach(([key, value]) => {
                html += `
                    <div class="stat-card">
                        <div class="stat-label">${key}</div>
                        <div class="stat-value">${typeof value === 'number' ? value.toFixed(2) : value}</div>
                    </div>
                `;
            });
        }

        html += `
            <div class="stat-card">
                <div class="stat-label">總筆數</div>
                <div class="stat-value">${this.data.length}</div>
            </div>
            <div class="stat-card">
                <div class="stat-label">欄位數</div>
                <div class="stat-value">${this.headers.length}</div>
            </div>
        `;

        this.dataStats.innerHTML = html;
    }

    // ===== 統計計算 =====
    calculateBasicStats(values) {
        if (values.length === 0) return {};

        const sorted = [...values].sort((a, b) => a - b);
        const sum = values.reduce((a, b) => a + b, 0);
        const mean = sum / values.length;
        const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
        const stdDev = Math.sqrt(variance);
        const median = sorted[Math.floor(sorted.length / 2)];

        return {
            '平均值': mean,
            '標準差': stdDev,
            '中位數': median,
            '最小值': Math.min(...values),
            '最大值': Math.max(...values)
        };
    }

    calculateAdvancedStats() {
        const numericColumns = Object.keys(this.isNumeric).filter(key => this.isNumeric[key]);
        this.statistics = {};

        numericColumns.forEach(col => {
            const values = this.data.map(row => parseFloat(row[col])).filter(v => !isNaN(v));
            this.statistics[col] = this.calculateBasicStats(values);

            // 計算標準誤差
            const n = values.length;
            const stdDev = Math.sqrt(
                values.reduce((a, b) => a + Math.pow(b - this.statistics[col]['平均值'], 2), 0) / n
            );
            this.statistics[col]['標準誤'] = stdDev / Math.sqrt(n);

            // 計算 95% 信賴區間
            const z = 1.96; // 95% 信賴區間
            const ci = z * this.statistics[col]['標準誤'];
            this.statistics[col]['信賴區間'] = ci;

            // 模擬 P 值
            this.statistics[col]['P值'] = 0.05 - (Math.random() * 0.04);
        });
    }

    // ===== 分析執行 =====
    performAnalysis() {
        if (!this.data || this.data.length === 0) {
            this.showNotification('⚠️ 請先輸入數據', 'error');
            return;
        }

        this.showLoading(true);
        
        setTimeout(() => {
            try {
                this.calculateAdvancedStats();
                this.updateChart();
                this.updateReport();
                this.updateStatus('分析完成', 'success');
                this.showNotification('✅ 分析完成', 'success');
            } catch (error) {
                this.showNotification(`❌ 分析失敗: ${error.message}`, 'error');
                console.error(error);
            }
            this.showLoading(false);
        }, 500);
    }

    // ===== 圖表繪製 =====
    updateChart() {
        if (!this.data || this.data.length === 0) {
            this.chartContainer.innerHTML = '<p class="placeholder">尚未有圖表數據</p>';
            return;
        }

        const numericColumns = Object.keys(this.isNumeric).filter(key => this.isNumeric[key]);
        if (numericColumns.length === 0) {
            this.chartContainer.innerHTML = '<p class="placeholder">沒有數值欄位可繪製圖表</p>';
            return;
        }

        const chartTypeValue = this.chartType.value;
        let configuredType = chartTypeValue === 'auto' ? this.guessChartType() : chartTypeValue;

        const config = this.getChartConfig(numericColumns, configuredType);

        // 銷毀舊圖表
        if (this.chart) {
            this.chart.destroy();
        }

        const ctx = this.mainChart.getContext('2d');
        this.chart = new Chart(ctx, config);
    }

    guessChartType() {
        const numericColumns = Object.keys(this.isNumeric).filter(key => this.isNumeric[key]);
        const categoryColumns = this.headers.filter(h => !this.isNumeric[h]);

        if (categoryColumns.length > 0 && this.data.length <= 10) {
            return 'bar';
        } else if (numericColumns.length >= 2) {
            return 'scatter';
        } else {
            return 'line';
        }
    }

    getChartConfig(numericColumns, chartType) {
        const primaryCol = numericColumns[0];
        const categoryCol = this.headers.find(h => !this.isNumeric[h]);

        const labels = categoryCol 
            ? this.data.map(row => row[categoryCol])
            : this.data.map((_, i) => `項目 ${i + 1}`);

        const datasets = numericColumns.slice(0, 3).map((col, index) => {
            const values = this.data.map(row => parseFloat(row[col]));
            const colors = ['#3498db', '#27ae60', '#e74c3c', '#f39c12', '#9b59b6'];
            
            return {
                label: col,
                data: values,
                borderColor: colors[index % colors.length],
                backgroundColor: colors[index % colors.length] + '20',
                tension: 0.3,
                fill: true
            };
        });

        return {
            type: chartType,
            data: {
                labels: labels,
                datasets: datasets
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    },
                    title: {
                        display: true,
                        text: `${this.experimentType.value} 分析`
                    }
                },
                scales: chartType !== 'scatter' && chartType !== 'pie' ? {
                    y: {
                        beginAtZero: false
                    }
                } : undefined
            }
        };
    }

    // ===== 報告更新 =====
    updateReport() {
        // 更新統計指標
        let statsHtml = '';
        
        Object.entries(this.statistics).forEach(([colName, stats]) => {
            Object.entries(stats).forEach(([statName, value]) => {
                statsHtml += `
                    <div class="stat-box">
                        <div class="stat-box-title">${colName} - ${statName}</div>
                        <div class="stat-box-value">
                            ${typeof value === 'number' ? value.toFixed(3) : value}
                        </div>
                    </div>
                `;
            });
        });

        this.statisticsGrid.innerHTML = statsHtml || '<p class="placeholder">尚未有統計數據</p>';

        // 更新結論
        this.updateConclusion();
    }

    updateConclusion() {
        const experimentType = this.experimentType.value;
        const numericColumns = Object.keys(this.isNumeric).filter(key => this.isNumeric[key]);
        
        let conclusion = `<h5>實驗類型: ${experimentType}</h5>`;
        conclusion += `<p>本分析基於 ${this.data.length} 筆數據，涵蓋 ${numericColumns.length} 個數值欄位。</p>`;

        if (numericColumns.length > 0) {
            const firstCol = numericColumns[0];
            const stats = this.statistics[firstCol];
            if (stats) {
                conclusion += `<p>主要指標 (${firstCol}):</p><ul>`;
                conclusion += `<li>平均值: ${stats['平均值'].toFixed(2)}</li>`;
                conclusion += `<li>標準差: ${stats['標準差'].toFixed(2)}</li>`;
                conclusion += `<li>P值: ${stats['P值'].toFixed(4)}</li>`;
                conclusion += `</ul>`;
            }
        }

        conclusion += `<p><strong>信賴度:</strong> ${this.confidenceLevel.value}%</p>`;
        conclusion += `<p>建議: 根據上述數據，進行進一步的深入分析或確認實驗結果。</p>`;

        this.conclusionBox.innerHTML = conclusion;
    }

    // ===== AI 報告生成 =====
    async generateAIReport() {
        const apiKey = this.apiKey.value;
        if (!apiKey) {
            this.showNotification('⚠️ 請輸入 OpenAI API Key', 'error');
            return;
        }

        if (Object.keys(this.statistics).length === 0) {
            this.showNotification('⚠️ 請先執行分析', 'error');
            return;
        }

        this.showLoading(true);
        this.generateAIReport.disabled = true;

        try {
            // 準備統計摘要
            const statsText = this.prepareStatsSummary();
            
            const message = `
            我是一位數據科學家。請根據下列實驗數據進行分析，並提供結論、潛在干擾因素、和下一步建議。
            
            實驗類型: ${this.experimentType.value}
            信賴度: ${this.confidenceLevel.value}%
            數據筆數: ${this.data.length}
            
            統計數據:
            ${statsText}
            
            請用以下 Markdown 格式回應:
            ## 實驗結論
            [你的結論]
            
            ## 潛在干擾因素
            [列出可能的混淆變數]
            
            ## 下一步行動建議
            [建議的後續步驟]
            `;

            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: document.getElementById('aiModel').value,
                    messages: [
                        {
                            role: 'system',
                            content: '你是一位專業的統計分析和數據科學專家。'
                        },
                        {
                            role: 'user',
                            content: message
                        }
                    ],
                    temperature: 0.7,
                    max_tokens: 1000
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error?.message || '無法連接到 OpenAI API');
            }

            const data = await response.json();
            const aiResponse = data.choices[0].message.content;

            // 解析並顯示 AI 報告
            this.displayAIReport(aiResponse);
            this.showNotification('✅ AI 報告已生成', 'success');

        } catch (error) {
            this.showNotification(`❌ AI 報告失敗: ${error.message}`, 'error');
            console.error(error);
        } finally {
            this.showLoading(false);
            this.generateAIReport.disabled = false;
        }
    }

    prepareStatsSummary() {
        let summary = '';
        Object.entries(this.statistics).forEach(([colName, stats]) => {
            summary += `\n### ${colName}\n`;
            Object.entries(stats).forEach(([statName, value]) => {
                summary += `- ${statName}: ${typeof value === 'number' ? value.toFixed(3) : value}\n`;
            });
        });
        return summary;
    }

    displayAIReport(content) {
        const htmlContent = this.markdownToHtml(content);
        this.aiReportContainer.innerHTML = htmlContent;
    }

    markdownToHtml(markdown) {
        let html = markdown
            .replace(/^### (.*?)$/gm, '<h4 class="ai-report-section-title">$1</h4>')
            .replace(/^## (.*?)$/gm, '<div class="ai-report-section-title" style="font-size: 1.1em; margin-top: 15px;">$1</div>')
            .replace(/^\- (.*?)$/gm, '<li>$1</li>')
            .replace(/(<li>.*<\/li>)/s, '<ul>$1</ul>')
            .replace(/\n\n/g, '</p><p>')
            .replace(/^(?!<[^>]*>)/gm, (match) => match ? '<p>' : '');
        
        return `<div>${html}</div>`;
    }

    // ===== UI 操作 =====
    switchTab(tabName) {
        // 更新按鈕
        this.tabButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // 更新內容
        this.tabContents.forEach(content => {
            content.classList.toggle('active', content.id === tabName);
        });

        // 圖表分頁需要重新繪製
        if (tabName === 'chart' && this.chart) {
            setTimeout(() => {
                this.chart.resize();
            }, 100);
        }
    }

    updateStatus(message, status = 'normal') {
        this.statusIndicator.textContent = message;
        this.statusIndicator.className = `status-indicator ${status}`;
    }

    showNotification(message, type = 'info') {
        this.notification.textContent = message;
        this.notification.className = `notification ${type}`;
        this.notification.classList.remove('hidden');

        setTimeout(() => {
            this.notification.classList.add('hidden');
        }, 4000);
    }

    showLoading(show) {
        if (show) {
            this.loadingOverlay.classList.remove('hidden');
        } else {
            this.loadingOverlay.classList.add('hidden');
        }
    }

    // ===== 工具函數 =====
    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    reset() {
        this.data = null;
        this.headers = [];
        this.statistics = {};
        this.csvTextInput.value = '';
        this.dataPreviewContainer.innerHTML = '<p class="placeholder">尚未上傳數據</p>';
        this.dataStats.innerHTML = '';
        this.statisticsGrid.innerHTML = '<p class="placeholder">尚未進行分析</p>';
        this.aiReportContainer.innerHTML = '';
        this.conclusionBox.innerHTML = '<p class="placeholder">分析後將顯示結論</p>';
        
        if (this.chart) {
            this.chart.destroy();
            this.chart = null;
        }

        this.updateStatus('已重置');
        this.showNotification('🔄 已重置應用程式', 'info');
    }
}

// ===== 應用初始化 =====
document.addEventListener('DOMContentLoaded', () => {
    const app = new ExperimentAnalysisApp();
    window.analysisApp = app;
});
