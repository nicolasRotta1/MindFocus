import { useState } from 'react';
import { ArrowRight, BookOpen, Minus, Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Brand } from '../../components/Navigation/Navigation';
import './landing-page.css';

export default function LandingPage() {
  const [pages, setPages] = useState(4);
  return (
    <main className="landing">
      <div className="scene">
        <header className="wrap row">
          <Brand />
          <nav aria-label="Acesso">
            <a href="#exemplo">Como funciona</a>
            <Link to="/login">Entrar</Link>
            <Link className="btn primary" to="/cadastro">Criar conta</Link>
          </nav>
        </header>
        <section className="intro wrap">
          <h1>Um hábito<br /><em>de cada vez.</em></h1>
          <p>Escolha uma meta, registre o que fez hoje e acompanhe seu progresso ao longo dos dias.</p>
          <Link to="/cadastro" className="btn primary">Começar agora <ArrowRight /></Link>
        </section>
      </div>
      <section className="example wrap" id="exemplo">
        <div>
          <p className="kicker">Como funciona</p>
          <h2>Até quatro páginas contam.</h2>
          <p>Se a meta é ler dez páginas, registre as que leu até agora. Ao continuar a leitura, atualize o total do dia. O histórico guarda o resultado, mesmo quando você para antes da meta.</p>
          <Link to="/cadastro">Criar meu primeiro hábito <ArrowRight /></Link>
        </div>
        <div className="sample">
          <div className="row"><BookOpen /><strong>Exemplo interativo</strong></div>
          <h3>Leitura diária</h3>
          <div className="row">
            <output>{pages} de 10 páginas</output>
            <div className="actions">
              <button className="icon" aria-label="Diminuir uma página" disabled={!pages} onClick={() => setPages(pages - 1)}><Minus /></button>
              <button className="icon" aria-label="Adicionar uma página" disabled={pages === 10} onClick={() => setPages(pages + 1)}><Plus /></button>
            </div>
          </div>
          <progress value={pages} max="10" aria-label="Meta de leitura" />
          <small aria-live="polite">{pages === 10 ? 'Meta atingida!' : 'Use os botões para mudar o total de hoje.'}</small>
        </div>
      </section>
    </main>
  );
}
