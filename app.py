from flask import Flask, render_template, request, jsonify
import os
from textblob import TextBlob
import uuid
import pandas as pd


app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

# Ensure upload directory exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/analyze', methods=['POST'])
def analyze_sentiment():
    if 'text' in request.form:
        text = request.form['text']
        analysis = analyze_text(text)
        return jsonify(analysis)
    elif 'file' in request.files:
        file = request.files['file']
        if file.filename == '':
            return jsonify({'error': 'No file selected'})
        
        if file:
            # Save file temporarily
            filename = str(uuid.uuid4()) + os.path.splitext(file.filename)[1]
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            
            # Check file extension
            file_ext = os.path.splitext(file.filename)[1].lower()
            
            try:
                if file_ext == '.csv':
                    # Process CSV file
                    df = pd.read_csv(filepath)
                    
                    # Check if the CSV has a text column
                    text_column = None
                    potential_columns = ['text', 'content', 'message', 'comment', 'review', 'description']
                    
                    for col in potential_columns:
                        if col in df.columns:
                            text_column = col
                            break
                    
                    if text_column is None and len(df.columns) > 0:
                        # If no matching column found, use the first column
                        text_column = df.columns[0]
                    
                    if text_column is not None:
                        # Combine all text in the column
                        all_text = ' '.join(df[text_column].astype(str).tolist())
                        analysis = analyze_text(all_text)
                        
                        # Add CSV-specific information
                        analysis['file_type'] = 'csv'
                        analysis['rows_analyzed'] = len(df)
                        analysis['column_used'] = text_column
                    else:
                        analysis = {'error': 'No suitable text column found in CSV'}
                else:
                    # Process text file
                    with open(filepath, 'r', encoding='utf-8') as f:
                        text = f.read()
                    analysis = analyze_text(text)
                
                # Clean up file after analysis
                os.remove(filepath)
                return jsonify(analysis)
            except Exception as e:
                # Try to clean up file if it exists
                if os.path.exists(filepath):
                    os.remove(filepath)
                return jsonify({'error': str(e)})
    
    return jsonify({'error': 'No text or file provided'})

def analyze_text(text):
    # Using TextBlob for sentiment analysis
    blob = TextBlob(text)
    
    # Get sentiment polarity (-1 to 1, where -1 is negative, 0 is neutral, 1 is positive)
    polarity = blob.sentiment.polarity
    
    # Get sentiment subjectivity (0 to 1, where 0 is objective, 1 is subjective)
    subjectivity = blob.sentiment.subjectivity
    
    # Determine sentiment category
    if polarity > 0.1:
        sentiment = "Positive"
    elif polarity < -0.1:
        sentiment = "Negative"
    else:
        sentiment = "Neutral"
    
    # Count sentences by sentiment
    sentences = blob.sentences
    positive_count = 0
    negative_count = 0
    neutral_count = 0
    
    for sentence in sentences:
        if sentence.sentiment.polarity > 0.1:
            positive_count += 1
        elif sentence.sentiment.polarity < -0.1:
            negative_count += 1
        else:
            neutral_count += 1
    
    # Calculate word count
    word_count = len(blob.words)
    
    # Return analysis results
    return {
        'sentiment': sentiment,
        'polarity': polarity,
        'subjectivity': subjectivity,
        'word_count': word_count,
        'positive_count': positive_count,
        'negative_count': negative_count,
        'neutral_count': neutral_count,
        'total_sentences': len(sentences)
    }

if __name__ == '__main__':
    app.run(debug=True)