// Register Chart.js datalabels plugin if available
if (typeof Chart !== 'undefined' && typeof ChartDataLabels !== 'undefined') {
    Chart.register(ChartDataLabels);
}

document.addEventListener('DOMContentLoaded', function() {
    // Global variables for charts
    let sentimentPieChart = null;
    let polaritySubjectivityChart = null;
    
    // Tab switching functionality
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');
    
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            
            // Remove active class from all buttons and contents
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            
            // Add active class to current button and content
            btn.classList.add('active');
            document.getElementById(tabId).classList.add('active');
        });
    });
    
    // File input handling
    const fileInput = document.getElementById('file');
    const fileName = document.querySelector('.file-name');
    
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length > 0) {
            fileName.textContent = fileInput.files[0].name;
        } else {
            fileName.textContent = 'No file selected';
        }
    });
    
    // Form submissions
    const textForm = document.getElementById('text-form');
    const fileForm = document.getElementById('file-form');
    
    textForm.addEventListener('submit', function(e) {
        e.preventDefault();
        const text = document.getElementById('text-area').value.trim();
        
        if (text) {
            analyzeText(text);
        } else {
            alert('Please enter some text to analyze.');
        }
    });
    
    fileForm.addEventListener('submit', function(e) {
        e.preventDefault();
        const file = fileInput.files[0];
        
        if (file) {
            analyzeFile(file);
        } else {
            alert('Please select a file to analyze.');
        }
    });
    
    // Analysis functions
    function analyzeText(text) {
        showLoader();
        
        const formData = new FormData();
        formData.append('text', text);
        
        fetch('/analyze', {
            method: 'POST',
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            hideLoader();
            displayResults(data);
        })
        .catch(error => {
            hideLoader();
            alert('Error analyzing text: ' + error);
        });
    }
    
    function analyzeFile(file) {
        showLoader();
        
        const formData = new FormData();
        formData.append('file', file);
        
        fetch('/analyze', {
            method: 'POST',
            body: formData
        })
        .then(response => response.json())
        .then(data => {
            hideLoader();
            if (data.error) {
                alert('Error: ' + data.error);
            } else {
                displayResults(data);
            }
        })
        .catch(error => {
            hideLoader();
            alert('Error analyzing file: ' + error);
        });
    }
    
    // Display functions
    function showLoader() {
        document.getElementById('loader').style.display = 'block';
        document.getElementById('result-content').style.display = 'none';
    }
    
    function hideLoader() {
        document.getElementById('loader').style.display = 'none';
        document.getElementById('result-content').style.display = 'block';
    }
    
    function displayResults(data) {
        // Set sentiment text and color
        const sentimentElement = document.getElementById('sentiment');
        sentimentElement.textContent = data.sentiment;
        
        if (data.sentiment === 'Positive') {
            sentimentElement.style.color = '#27ae60';
        } else if (data.sentiment === 'Negative') {
            sentimentElement.style.color = '#e74c3c';
        } else {
            sentimentElement.style.color = '#f39c12';
        }
        
        // Set polarity meter
        const polarityMeter = document.getElementById('polarity-meter');
        const polarityValue = document.getElementById('polarity-value');
        
        // Convert polarity from -1...1 to 0...100 for the meter
        const polarityPercentage = ((data.polarity + 1) / 2) * 100;
        polarityMeter.style.width = polarityPercentage + '%';
        polarityValue.textContent = data.polarity.toFixed(2);
        
        // Set color based on polarity
        if (data.polarity > 0.1) {
            polarityMeter.style.backgroundColor = '#27ae60';
        } else if (data.polarity < -0.1) {
            polarityMeter.style.backgroundColor = '#e74c3c';
        } else {
            polarityMeter.style.backgroundColor = '#f39c12';
        }
        
        // Set subjectivity meter
        const subjectivityMeter = document.getElementById('subjectivity-meter');
        const subjectivityValue = document.getElementById('subjectivity-value');
        
        subjectivityMeter.style.width = (data.subjectivity * 100) + '%';
        subjectivityValue.textContent = data.subjectivity.toFixed(2);
        
        // Set word count
        document.getElementById('word-count').textContent = data.word_count;
        
        // Set sentence counts
        document.getElementById('positive-count').textContent = data.positive_count || 0;
        document.getElementById('negative-count').textContent = data.negative_count || 0;
        document.getElementById('neutral-count').textContent = data.neutral_count || 0;
        
        // Add CSV-specific information if available
        if (data.file_type === 'csv') {
            // Check if CSV info section already exists
            let csvInfoSection = document.getElementById('csv-info');
            if (!csvInfoSection) {
                // Create CSV info section
                csvInfoSection = document.createElement('div');
                csvInfoSection.id = 'csv-info';
                csvInfoSection.className = 'csv-info';
                document.getElementById('result-content').appendChild(csvInfoSection);
            }
            
            // Update CSV info content
            csvInfoSection.innerHTML = `
                <div class="csv-info-header">CSV File Analysis</div>
                <div class="csv-info-item">
                    <span class="csv-info-label">Rows Analyzed:</span>
                    <span class="csv-info-value">${data.rows_analyzed}</span>
                </div>
                <div class="csv-info-item">
                    <span class="csv-info-label">Column Used:</span>
                    <span class="csv-info-value">${data.column_used}</span>
                </div>
            `;
        } else {
            // Remove CSV info section if it exists
            const csvInfoSection = document.getElementById('csv-info');
            if (csvInfoSection) {
                csvInfoSection.remove();
            }
        }
        
        // Create or update sentiment pie chart
        createSentimentPieChart(data.sentiment);
        
        // Create or update polarity and subjectivity bar chart
        createPolaritySubjectivityChart(data.polarity, data.subjectivity);
    }
    
    // Function to create or update sentiment pie chart
    function createSentimentPieChart(sentiment) {
        const ctx = document.getElementById('sentimentPieChart').getContext('2d');
        
        // Get sentence counts for chart data
        const positiveCount = parseInt(document.getElementById('positive-count').textContent) || 0;
        const negativeCount = parseInt(document.getElementById('negative-count').textContent) || 0;
        const neutralCount = parseInt(document.getElementById('neutral-count').textContent) || 0;
        
        // Destroy previous chart if it exists
        if (sentimentPieChart) {
            sentimentPieChart.destroy();
        }
        
        // Create new chart
        sentimentPieChart = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: ['Positive', 'Neutral', 'Negative'],
                datasets: [{
                    data: [positiveCount, neutralCount, negativeCount],
                    backgroundColor: ['#27ae60', '#f39c12', '#e74c3c'],
                    borderColor: ['#fff', '#fff', '#fff'],
                    borderWidth: 2
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw;
                                const data = context.chart.data.datasets[0].data;
                                const total = data.reduce((a, b) => a + b, 0);
                                const pct = total ? ((value / total) * 100).toFixed(1) + '%' : '0%';
                                return `${label}: ${value} (${pct})`;
                            }
                        }
                    },
                    datalabels: {
                        formatter: function(value, context) {
                            const data = context.dataset.data;
                            const total = data.reduce((a, b) => a + b, 0);
                            const pct = total ? ((value / total) * 100).toFixed(1) : '0.0';
                            return pct + '%';
                        },
                        color: '#fff',
                        font: { weight: 'bold', size: 12 }
                    }
                }
            }
        });
    }
    
    // Function to create or update polarity and subjectivity bar chart
    function createPolaritySubjectivityChart(polarity, subjectivity) {
        const ctx = document.getElementById('polaritySubjectivityChart').getContext('2d');
        
        // Destroy previous chart if it exists
        if (polaritySubjectivityChart) {
            polaritySubjectivityChart.destroy();
        }
        
        // Create new chart
        polaritySubjectivityChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Polarity', 'Subjectivity'],
                datasets: [{
                    label: 'Score',
                    data: [polarity, subjectivity],
                    backgroundColor: [
                        polarity > 0.1 ? '#27ae60' : (polarity < -0.1 ? '#e74c3c' : '#f39c12'),
                        subjectivity > 0.5 ? '#3498db' : '#9b59b6'
                    ],
                    borderColor: [
                        polarity > 0.1 ? '#27ae60' : (polarity < -0.1 ? '#e74c3c' : '#f39c12'),
                        subjectivity > 0.5 ? '#3498db' : '#9b59b6'
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 1,
                        ticks: {
                            callback: function(value) {
                                return value.toFixed(1);
                            }
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.dataset.label || '';
                                const value = context.raw;
                                return label + ': ' + value.toFixed(2);
                            }
                        }
                    }
                }
            }
        });
    }
});