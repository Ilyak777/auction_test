import './styles.css';

const tiles = [
  {
    title: 'API готовится',
    copy: 'Бэкенд на NestJS слушает порт 3000 и отдаёт приветственный GET /.'
  },
  {
    title: 'UI заглушка',
    copy: 'Здесь пока просто декорации на React, позже заменим на полноценные экраны.'
  },
  {
    title: 'Монорепа',
    copy: 'Вся сборка лежит в npm workspaces: apps/backend и apps/frontend.'
  }
];

export default function App() {
  return (
    <div className="page">
      <div className="shell">
        <div className="eyebrow">React placeholder</div>
        <h1>Аукцион в разработке</h1>
        <p className="lead">
          Быстрая заглушка для фронтенда. Можно запускать, щёлкать и проверять
          что сборка живёт. Когда появится дизайн/логика, сюда заедут настоящие
          компоненты.
        </p>

        <div className="tiles">
          {tiles.map(({ title, copy }) => (
            <div className="tile" key={title}>
              <h3 className="tile-title">{title}</h3>
              <p className="tile-copy">{copy}</p>
            </div>
          ))}
        </div>

        <div className="cta-row">
          <a className="btn" href="http://localhost:3000" target="_blank" rel="noreferrer">
            Открыть привет от бэка
          </a>
          <span className="hint">
            Запусти `npm run dev:backend` и `npm run dev:frontend` из корня, чтобы увидеть всё вместе.
          </span>
        </div>
      </div>
    </div>
  );
}
