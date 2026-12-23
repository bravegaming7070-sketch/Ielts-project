import React from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../../controllers/AppController';
import { BrandLogo } from './BrandLogo';

export const Footer: React.FC = () => {
  const { setPricingModalOpen } = useApp();

  return (
    <footer className="lb-footer">
      <div className="lb-container">
        <div className="lb-footer-grid">
          <div>
            <Link to="/" style={{ textDecoration: 'none' }}>
              <BrandLogo />
            </Link>
            <p style={{ marginTop: 14, maxWidth: 280, fontSize: '0.9rem', color: 'var(--lb-muted)' }}>
              Computer-delivered IELTS practice tests, instant band calculators, vocabulary flashcards, and writing analytics in one workspace.
            </p>
          </div>

          <div>
            <h4>IELTS Practice</h4>
            <ul>
              <li><Link to="/ielts">All Practice Tests</Link></li>
              <li><Link to="/ielts/reading">Reading Tests</Link></li>
              <li><Link to="/ielts/listening">Listening Tests</Link></li>
              <li><Link to="/ielts/writing">Writing Tasks</Link></li>
              <li><Link to="/ielts/speaking">Speaking Mock</Link></li>
              <li><Link to="/daily-challenge">Daily Exam</Link></li>
            </ul>
          </div>

          <div>
            <h4>Calculators &amp; Tools</h4>
            <ul>
              <li><Link to="/calculators/overall">Overall Band Calculator</Link></li>
              <li><Link to="/calculators/listening">Listening Score Calculator</Link></li>
              <li><Link to="/calculators/reading">Reading Score Calculator</Link></li>
              <li><Link to="/tools/writing-evaluator">Writing Evaluator</Link></li>
              <li><Link to="/tools/grammar-improver">Grammar &amp; Clarity Check</Link></li>
              <li><Link to="/flashcards">Flashcards Studio</Link></li>
            </ul>
          </div>

          <div>
            <h4>Study Workspace</h4>
            <ul>
              <li><Link to="/progress">Band Score Progress</Link></li>
              <li><Link to="/tools/paraphrase-lab">Paraphrase Lab</Link></li>
              <li><Link to="/tools/dictation">Dictation &amp; Shadowing</Link></li>
              <li>
                <button
                  type="button"
                  onClick={() => setPricingModalOpen(true)}
                  style={{
                    background: 'none',
                    border: 0,
                    padding: 0,
                    color: 'var(--lb-text)',
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                  }}
                >
                  Pro Study Plans
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--lb-line)',
            paddingTop: 20,
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
            fontSize: '0.82rem',
            color: 'var(--lb-muted)',
          }}
        >
          <span>© {new Date().getFullYear()} LexiBand IELTS Study Workspace</span>
          <span>Highlight any text on a passage to save a Flashcard instantly.</span>
        </div>
      </div>
    </footer>
  );
};
