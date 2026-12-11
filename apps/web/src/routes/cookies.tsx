import { createFileRoute, Link } from "@tanstack/react-router";

import { EmailLink, LegalPage, LegalTable, type LegalSection } from "@/components/legal";
import {
  CONTACT_EMAIL,
  COOKIE_NOTICE_STORAGE_KEY,
  KNOWN_DEVICE_DAYS,
  LEGAL_VERSION,
  SERVICE_NAME,
  SESSION_DAYS,
} from "@/lib/legal";

export const Route = createFileRoute("/cookies")({
  head: () => ({
    meta: [
      { title: `Política de Cookies · ${SERVICE_NAME}` },
      {
        name: "description",
        content: `Os cookies e o armazenamento no navegador que o ${SERVICE_NAME} usa: apenas os estritamente necessários, sem publicidade, analytics ou rastreadores.`,
      },
    ],
  }),
  component: CookiePolicy,
});

// The notice key carries the legal version; show the pattern, not today's value.
const NOTICE_KEY_PATTERN = COOKIE_NOTICE_STORAGE_KEY.replace(LEGAL_VERSION, "<versão>");

const summary = (
  <>
    <p>
      <strong>Em resumo:</strong>
    </p>
    <ul>
      <li>
        Usamos só o que é estritamente necessário: cookies para manter você conectado e proteger sua
        conta, o armazenamento local para guardar seu progresso e o cache que faz o app funcionar
        sem internet.
      </li>
      <li>
        Não usamos cookies de publicidade, de análise (analytics), de redes sociais nem de
        terceiros. As fontes do app vêm do mesmo endereço do app, não de outro site.
      </li>
      <li>Por isso não pedimos consentimento, mas explicamos tudo aqui.</li>
    </ul>
  </>
);

const sections: LegalSection[] = [
  {
    id: "o-que-sao",
    title: "O que são cookies e armazenamento local",
    content: (
      <>
        <p>
          <strong>Cookies</strong> são pequenos arquivos que um site grava no seu navegador e que
          voltam a ser enviados a ele nas visitas seguintes. Servem, por exemplo, para lembrar que
          você entrou na sua conta.
        </p>
        <p>
          O <strong>armazenamento local</strong> (localStorage) e o <strong>cache do app</strong>{" "}
          (Cache Storage, usado pelo service worker) são áreas parecidas dentro do navegador. A
          diferença é que o que fica nelas não é enviado automaticamente para nenhum servidor: só o
          próprio app, no seu dispositivo, lê esses dados.
        </p>
        <p>
          Esta política segue o Guia Orientativo da ANPD sobre cookies e proteção de dados pessoais
          (2022) e complementa a <Link to="/privacy">Política de Privacidade</Link>.
        </p>
      </>
    ),
  },
  {
    id: "o-que-usamos",
    title: "O que usamos",
    content: (
      <>
        <p>
          Todos os itens abaixo são próprios (do {SERVICE_NAME}, nenhum de terceiros) e estritamente
          necessários para o funcionamento do serviço que você usa.
        </p>
        <LegalTable
          caption="Cookies e armazenamento usados pelo app"
          columns={["Nome", "Tipo", "Para que serve", "Duração"]}
          rows={[
            [
              <>
                <code>__Secure-better-auth.session_token</code> (em ambiente de desenvolvimento,{" "}
                <code>better-auth.session_token</code>)
              </>,
              "Cookie próprio, HttpOnly (inacessível a scripts), Secure (só em conexão segura), SameSite=Lax",
              "Manter você conectado à sua conta com segurança. Só existe se você entrar em uma conta; convidados não o recebem.",
              `${SESSION_DAYS} dias, renovados enquanto você usa o app. É apagado quando você sai da conta.`,
            ],
            [
              <>
                <code>__Secure-htfc.device</code> (em desenvolvimento, <code>htfc.device</code>)
              </>,
              "Cookie próprio, HttpOnly, Secure, SameSite=Lax, enviado só às páginas de autenticação",
              "Segurança: reconhecer um navegador que já entrou na conta ou trocou a senha dela, para que estranhos que tentem entrar nela, ou que peçam a redefinição da senha, não bloqueiem você nem impeçam você de receber o e-mail de redefinição. Guarda um código derivado do seu e-mail e da sua senha protegida (hash com chave), que não permite lê-lo nem dá acesso à conta.",
              `${KNOWN_DEVICE_DAYS} dias após o último login ou troca de senha neste navegador, mesmo que você saia da conta. É apagado se você excluir a conta neste navegador.`,
            ],
            [
              <>
                <code>htfc.guest.progress.v2</code> e <code>htfc.access.v1</code>
              </>,
              "Armazenamento local (localStorage)",
              "Só no modo convidado: guardar seu progresso e suas preferências (como o som) e lembrar que você escolheu continuar sem conta. É o único lugar onde o progresso de convidado fica. Com conta, seu progresso fica no nosso servidor.",
              "Até você entrar em uma conta (o progresso passa para ela), apagar o progresso no app ou limpar os dados do site no navegador.",
            ],
            [
              <code key="message">better-auth.message</code>,
              "Armazenamento local (localStorage)",
              "Avisar as outras abas abertas do app quando você entra ou sai da conta. Não contém dados pessoais.",
              "Até você limpar os dados do site no navegador.",
            ],
            [
              <code key="notice">{NOTICE_KEY_PATTERN}</code>,
              "Armazenamento local (localStorage)",
              "Lembrar que você já viu o aviso sobre cookies, para não mostrá-lo de novo até esta política mudar.",
              "Até você limpar os dados do site no navegador.",
            ],
            [
              <>
                Caches do service worker (<code>workbox-precache-*</code>)
              </>,
              "Cache Storage (aplicativo instalável, PWA)",
              "Guardar os arquivos do app (código, estilos, imagens e fontes) para ele abrir mais rápido e funcionar sem internet. Não contém dados pessoais.",
              "Até ser substituído por uma nova versão do app ou você limpar os dados do site.",
            ],
          ]}
        />
      </>
    ),
  },
  {
    id: "base-legal",
    title: "Por que não pedimos consentimento",
    content: (
      <>
        <p>
          O Guia da ANPD separa os cookies estritamente necessários, sem os quais o serviço pedido
          não funciona, dos não necessários, como os de publicidade e de análise. Só usamos os
          primeiros, com estas bases legais (LGPD, art. 7º):
        </p>
        <ul>
          <li>
            <strong>Execução de contrato (inciso V)</strong> para o cookie de sessão: sem ele não é
            possível entrar na conta que você criou.
          </li>
          <li>
            <strong>Legítimo interesse (inciso IX)</strong> para o cookie de segurança
            (htfc.device): protege sua conta contra tentativas de login e pedidos de redefinição de
            senha feitos por estranhos sem bloquear você, e não é usado para rastrear você.
          </li>
          <li>
            <strong>Legítimo interesse (inciso IX)</strong> para o armazenamento local e o cache do
            app: fazem o app funcionar, inclusive offline, ficam no seu dispositivo e não são usados
            para rastrear você.
          </li>
        </ul>
        <p>
          Por isso não exibimos um banner de consentimento, apenas um aviso informativo. Se algum
          dia usarmos cookies ou tecnologias não necessárias (por exemplo, de estatísticas), elas
          ficarão desligadas até você consentir, com opções separadas por finalidade, e recusar será
          tão fácil quanto aceitar.
        </p>
      </>
    ),
  },
  {
    id: "o-que-nao-usamos",
    title: "O que não usamos",
    content: (
      <ul>
        <li>Cookies ou ferramentas de análise de uso (analytics) ou de mapas de calor.</li>
        <li>Cookies de publicidade, remarketing ou de redes sociais (pixels, botões de curtir).</li>
        <li>
          Qualquer recurso de terceiros carregado ao abrir o app: fontes e imagens vêm do mesmo
          endereço do app.
        </li>
        <li>Técnicas de identificação do dispositivo (fingerprinting).</li>
      </ul>
    ),
  },
  {
    id: "como-gerenciar",
    title: "Como gerenciar ou apagar",
    content: (
      <>
        <p>
          Você pode ver e apagar cookies e dados de sites nas configurações do seu navegador,
          geralmente em “Privacidade” ou “Dados de sites”. Se instalou o app, desinstalá-lo também
          remove seus dados no dispositivo. Saiba o que acontece:
        </p>
        <ul>
          <li>
            <strong>Apagar ou bloquear o cookie de sessão:</strong> você sai da conta e não consegue
            entrar enquanto ele estiver bloqueado. Seu progresso na conta continua guardado.
          </li>
          <li>
            <strong>Apagar ou bloquear o cookie de segurança:</strong> você continua conectado, mas
            este navegador deixa de ser reconhecido até o próximo login. Se estranhos errarem sua
            senha muitas vezes, o login nele pode ficar bloqueado por um tempo; e, em dias com
            muitos pedidos de redefinição de senha, um pedido feito nele pode ser recusado até o dia
            seguinte.
          </li>
          <li>
            <strong>Apagar o armazenamento local no modo convidado:</strong> seu progresso é perdido
            de vez, pois ele não existe em nenhum outro lugar.
          </li>
          <li>
            <strong>Apagar o cache do app:</strong> nada se perde; os arquivos são baixados de novo
            na próxima visita, mas o app não abre sem internet até isso acontecer.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "sites-de-terceiros",
    title: "Sites de terceiros",
    content: (
      <p>
        A biblioteca tem links para sites como Lichess e YouTube. Se você abrir um deles, esses
        sites podem usar os próprios cookies, de acordo com as políticas deles, que não controlamos.
      </p>
    ),
  },
  {
    id: "alteracoes-e-contato",
    title: "Alterações e contato",
    content: (
      <p>
        Se esta política mudar, a data e a versão no topo da página serão atualizadas e o aviso
        sobre cookies voltará a aparecer no app. Dúvidas: escreva para{" "}
        <EmailLink address={CONTACT_EMAIL} />.
      </p>
    ),
  },
];

function CookiePolicy() {
  return <LegalPage document="cookies" summary={summary} sections={sections} />;
}
