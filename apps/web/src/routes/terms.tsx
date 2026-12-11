import { createFileRoute, Link } from "@tanstack/react-router";

import { EmailLink, LegalCallout, LegalPage, type LegalSection } from "@/components/legal";
import {
  AGE_POLICY,
  CONTACT_EMAIL,
  CONTROLLER,
  LAST_UPDATED,
  LEGAL_VERSION,
  LICENSE_NAME,
  REPOSITORY_URL,
  SERVICE_NAME,
} from "@/lib/legal";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: `Termos de Uso · ${SERVICE_NAME}` },
      {
        name: "description",
        content: `As regras para usar o ${SERVICE_NAME}: conta, idade mínima, uso aceitável, propriedade intelectual, responsabilidades e lei aplicável.`,
      },
    ],
  }),
  component: TermsOfUse,
});

const { childAgeLimit, adultAge } = AGE_POLICY;

const summary = (
  <>
    <p>
      <strong>Em resumo:</strong>
    </p>
    <ul>
      <li>
        O {SERVICE_NAME} é um projeto pessoal de código aberto, gratuito e sem anúncios, para
        aprender xadrez.
      </li>
      <li>
        Menores de {adultAge} anos precisam da autorização de um responsável; menores de{" "}
        {childAgeLimit} anos não criam conta própria.
      </li>
      <li>Use o serviço de boa-fé: sem ataques, robôs, raspagem de dados ou abuso.</li>
      <li>Você pode excluir sua conta quando quiser, direto no app.</li>
    </ul>
    <p>Este resumo ajuda a leitura, mas o que vale é o texto completo abaixo.</p>
  </>
);

const sections: LegalSection[] = [
  {
    id: "aceitacao",
    title: "Aceitação e versão destes Termos",
    content: (
      <>
        <p>
          Estes Termos de Uso regulam o uso do <strong>{SERVICE_NAME}</strong>, oferecido por{" "}
          <strong>{CONTROLLER.name}</strong> (“nós”), pessoa física que criou e mantém o projeto.
          Não há uma empresa por trás do serviço.
        </p>
        <p>
          Estes Termos tratam do uso deste site. O uso do código-fonte é regido pela licença do
          projeto (veja{" "}
          <Link to="/terms" hash="propriedade-intelectual">
            código aberto e propriedade intelectual
          </Link>
          ), e quem hospeda a própria cópia responde por ela.
        </p>
        <p>
          Ao criar uma conta, você declara que leu e aceita estes Termos e a{" "}
          <Link to="/privacy">Política de Privacidade</Link>, que fazem parte do mesmo acordo, assim
          como a <Link to="/cookies">Política de Cookies</Link>. Guardamos a versão aceita e a data
          e hora do aceite. Quem usa o app como convidado também deve seguir estas regras.
        </p>
        <p>
          Versão em vigor: <strong>{LEGAL_VERSION}</strong>, de {LAST_UPDATED}. Se você não concorda
          com estes Termos, não use o serviço.
        </p>
      </>
    ),
  },
  {
    id: "servico",
    title: "O que é o serviço",
    content: (
      <>
        <p>
          O {SERVICE_NAME} é um aplicativo gratuito para aprender xadrez. Ele oferece lições
          guiadas, puzzles, estudo de aberturas, partidas contra bots (que rodam no seu próprio
          dispositivo), um acervo de partidas clássicas comentadas (Vault), uma biblioteca com
          indicações de livros, vídeos e sites, um plano diário e o acompanhamento do seu progresso.
        </p>
        <p>
          Você pode usá-lo com uma conta, que guarda seu progresso nos nossos servidores, ou como
          convidado, caso em que o progresso fica só no seu navegador.
        </p>
        <p>
          O serviço é gratuito e não tem anúncios. O conteúdo tem fim educativo: não garantimos um
          resultado específico, como ganho de rating.
        </p>
      </>
    ),
  },
  {
    id: "idade",
    title: "Idade mínima e responsáveis",
    content: (
      <>
        <ul>
          <li>
            <strong>A partir de {adultAge} anos:</strong> você pode criar uma conta e aceitar estes
            Termos por conta própria.
          </li>
          <li>
            <strong>
              De {childAgeLimit} a {adultAge - 1} anos:
            </strong>{" "}
            a conta só pode ser criada com a autorização da mãe, do pai ou do responsável legal, que
            aceita estes Termos junto com o adolescente, representando-o até os 16 anos e
            assistindo-o a partir dessa idade (Código Civil, arts. 3º, 4º e 1.634, VII). Ao marcar a
            caixa de aceite, o adolescente declara ter essa autorização.
          </li>
          <li>
            <strong>Menores de {childAgeLimit} anos:</strong> não podem criar conta própria. Podem
            usar o app como convidado ou por meio de uma conta criada pelo responsável, em nome e
            com o e-mail dele, que a administra e acompanha o uso. Ao fazer isso, o responsável dá o
            consentimento específico e em destaque exigido pelo art. 14, § 1º, da LGPD, como explica
            a{" "}
            <Link to="/privacy" hash="criancas-e-adolescentes">
              Política de Privacidade
            </Link>
            .
          </li>
        </ul>
        <p>
          O responsável responde pelo uso da conta por menores sob sua guarda. Se soubermos que uma
          conta foi criada em desacordo com estas regras, podemos excluí-la.
        </p>
        <LegalCallout title="Para crianças e adolescentes">
          <p>
            Antes de criar uma conta, mostre estas regras para sua mãe, seu pai ou responsável. Se
            você tem menos de {childAgeLimit} anos, jogue como convidado ou peça para um adulto
            criar a conta. Seja gentil e jogue limpo!
          </p>
        </LegalCallout>
      </>
    ),
  },
  {
    id: "conta",
    title: "Sua conta",
    content: (
      <>
        <ul>
          <li>
            Informe dados verdadeiros e mantenha seu e-mail atualizado: é por ele que identificamos
            você e é para ele que enviamos o link se você esquecer a senha.
          </li>
          <li>A conta é pessoal: não a compartilhe, venda ou transfira.</li>
          <li>
            Mantenha sua senha em sigilo e use uma senha que você não use em outros serviços. Você
            responde pelo que for feito na sua conta por falta de cuidado com ela.
          </li>
          <li>
            Se suspeitar de acesso indevido, encerre as sessões em todos os dispositivos e nos avise
            em <EmailLink address={CONTACT_EMAIL} />.
          </li>
        </ul>
        <p>
          No modo convidado, o progresso fica só no seu navegador. Se você limpar os dados do
          navegador, trocar de dispositivo ou desinstalar o app, esse progresso se perde e não temos
          como recuperá-lo. Crie uma conta para guardá-lo com segurança.
        </p>
      </>
    ),
  },
  {
    id: "uso-aceitavel",
    title: "Uso aceitável",
    content: (
      <>
        <p>Use o serviço de boa-fé e de acordo com a lei. Não é permitido:</p>
        <ul>
          <li>
            atacar, sobrecarregar ou tentar invadir este site, testar vulnerabilidades nele sem
            autorização ou contornar limites e medidas de segurança (para pesquisar falhas, use uma
            cópia do código no seu computador e nos avise em particular do que encontrar);
          </li>
          <li>criar contas em massa ou de forma automatizada, ou usar contas falsas;</li>
          <li>
            usar robôs ou scripts que sobrecarreguem o site, ou para manipular XP, rating,
            sequências e outros resultados (o conteúdo está no repositório: não é preciso extraí-lo
            do site);
          </li>
          <li>acessar a conta de outra pessoa ou se passar por alguém;</li>
          <li>usar nomes ofensivos, discriminatórios ou que violem direitos de terceiros.</li>
        </ul>
        <p>
          Estas regras valem para o uso deste site e não restringem o que a licença do código
          permite fazer com ele.
        </p>
        <p>
          Usar engines ou outras ajudas enquanto estuda é escolha sua: o único prejudicado é o seu
          aprendizado. O que é proibido é usar ferramentas para fraudar ou atacar o próprio serviço.
        </p>
      </>
    ),
  },
  {
    id: "propriedade-intelectual",
    title: "Código aberto e propriedade intelectual",
    content: (
      <>
        <p>
          O {SERVICE_NAME} é um projeto de código aberto. O código e os conteúdos criados para ele
          (lições, explicações, comentários, puzzles e textos) estão em{" "}
          <a href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
            um repositório público no GitHub
          </a>{" "}
          e podem ser usados, copiados, modificados e distribuídos nas condições da licença{" "}
          {LICENSE_NAME}, cujo texto está no repositório. Nada nestes Termos restringe os direitos
          que ela concede. Os direitos autorais continuam sendo de quem criou cada parte (Leis nº
          9.609/1998 e nº 9.610/1998).
        </p>
        <p>
          Para usar este site, basta seguir estes Termos: não é preciso conhecer nem aceitar a
          licença do código.
        </p>
        <ul>
          <li>
            Livros, autores, sites, canais e marcas citados na biblioteca pertencem a seus
            titulares. A menção serve só como indicação e não significa parceria, patrocínio ou
            endosso. Trechos de obras em domínio público são reproduzidos com a indicação da fonte.
          </li>
          <li>
            Os lances de partidas históricas são fatos públicos e não pertencem a ninguém. Os
            comentários e as explicações sobre elas fazem parte do projeto e seguem a licença dele.
          </li>
          <li>
            Alguns elementos gráficos, como o desenho das peças, são de terceiros e são usados sob
            licenças livres, com os devidos créditos.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "seu-conteudo",
    title: "Seu conteúdo",
    content: (
      <p>
        O único conteúdo que você insere é o nome do seu perfil. Ele continua sendo seu; você nos
        autoriza apenas a guardá-lo e exibi-lo para você dentro do serviço. Não há perfis públicos
        nem recursos sociais.
      </p>
    ),
  },
  {
    id: "disponibilidade",
    title: "Disponibilidade e mudanças no serviço",
    content: (
      <>
        <p>
          O serviço é um projeto pessoal, oferecido gratuitamente, “no estado em que se encontra”.
          Não garantimos que ele estará sempre disponível, sem interrupções ou sem erros. Não há
          acordo de nível de serviço (SLA). Podemos fazer manutenções, mudar, incluir ou remover
          funções e conteúdos para melhorar o app.
        </p>
        <p>
          Se decidirmos encerrar o serviço, avisaremos no app com pelo menos 30 dias de
          antecedência, para que você possa exportar seus dados.
        </p>
      </>
    ),
  },
  {
    id: "responsabilidade",
    title: "Limitação de responsabilidade",
    content: (
      <>
        <p>
          Nada nestes Termos afasta ou limita os direitos que a LGPD e, quando aplicável, o Código
          de Defesa do Consumidor (Lei nº 8.078/1990) garantem a você. Respondemos pelos danos que
          causarmos nos termos da lei.
        </p>
        <p>Dentro desses limites, não respondemos por:</p>
        <ul>
          <li>
            perda do progresso guardado só no navegador (modo convidado) quando os dados do
            navegador forem apagados;
          </li>
          <li>
            danos causados por culpa exclusiva sua ou de terceiros, como o uso da sua senha por
            alguém a quem você a deu;
          </li>
          <li>conteúdos, produtos e práticas de sites de terceiros indicados na biblioteca;</li>
          <li>
            falhas causadas por caso fortuito ou força maior, como quedas gerais de internet ou de
            energia.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "encerramento",
    title: "Suspensão, encerramento e exclusão da conta",
    content: (
      <>
        <p>
          <strong>Por você:</strong> você pode excluir sua conta a qualquer momento em{" "}
          <em>Progress</em>, seção <em>Account &amp; privacy</em>, opção <em>Delete account</em>,
          confirmando sua senha. A exclusão é imediata e apaga sua conta, suas sessões e seu
          progresso; antes, você pode baixar seus dados com <em>Export my data</em>.
        </p>
        <p>
          <strong>Por nós:</strong> podemos suspender ou encerrar uma conta que viole estes Termos
          ou a lei, ou que ponha em risco a segurança do serviço ou de outras pessoas. Sempre que
          possível e seguro, avisaremos antes pelo e-mail da conta, com o motivo, e você poderá
          contestar a decisão em <EmailLink address={CONTACT_EMAIL} />.
        </p>
        <p>
          Em qualquer caso, registros de acesso e backups são apagados nos prazos indicados na{" "}
          <Link to="/privacy" hash="retencao">
            Política de Privacidade
          </Link>
          .
        </p>
      </>
    ),
  },
  {
    id: "alteracoes",
    title: "Alterações destes Termos",
    content: (
      <p>
        Podemos atualizar estes Termos para refletir mudanças no serviço ou na lei. Mudanças
        relevantes geram uma nova versão, avisada no app antes de entrar em vigor; para continuar
        usando sua conta, você precisará ler e aceitar a nova versão. Se não concordar, você pode
        exportar seus dados e excluir a conta. Mudanças só valem para o futuro.
      </p>
    ),
  },
  {
    id: "lei-e-foro",
    title: "Lei aplicável e foro",
    content: (
      <>
        <p>Estes Termos são regidos pelas leis do Brasil.</p>
        <p>
          Você pode propor qualquer ação no foro do seu domicílio. Nos demais casos, vale o foro
          definido em lei.
        </p>
        <p>
          Antes de recorrer à Justiça, fale com a gente: a maioria dos problemas se resolve
          rapidamente por e-mail.
        </p>
      </>
    ),
  },
  {
    id: "disposicoes-gerais",
    title: "Disposições gerais",
    content: (
      <ul>
        <li>Se alguma cláusula for considerada inválida, as demais continuam valendo.</li>
        <li>
          Se deixarmos de exigir alguma regra em algum momento, isso não significa que abrimos mão
          dela.
        </li>
        <li>Você não pode transferir seus direitos e deveres destes Termos a outra pessoa.</li>
      </ul>
    ),
  },
  {
    id: "contato",
    title: "Contato",
    content: (
      <ul>
        <li>
          Conta, privacidade, segurança ou dúvidas sobre estes Termos:{" "}
          <EmailLink address={CONTACT_EMAIL} />
        </li>
        <li>
          Erros e sugestões:{" "}
          <a href={`${REPOSITORY_URL}/issues`} target="_blank" rel="noopener noreferrer">
            issues no GitHub
          </a>{" "}
          (são públicas: não inclua dados pessoais)
        </li>
      </ul>
    ),
  },
];

function TermsOfUse() {
  return <LegalPage document="terms" summary={summary} sections={sections} />;
}
