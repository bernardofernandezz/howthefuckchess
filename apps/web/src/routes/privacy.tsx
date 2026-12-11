import { createFileRoute, Link } from "@tanstack/react-router";

import {
  EmailLink,
  LegalCallout,
  LegalPage,
  LegalTable,
  type LegalSection,
} from "@/components/legal";
import {
  ACCESS_LOG_RETENTION_DAYS,
  AGE_POLICY,
  ANPD_URL,
  BACKUP_RETENTION_DAYS,
  CONTACT_EMAIL,
  CONTROLLER,
  EMAIL_LOG_RETENTION_DAYS,
  PROVIDERS_COUNTRY,
  SERVICE_PROVIDERS,
  HOSTING_REGION,
  RATE_LIMIT_RECORD_MAX_HOURS,
  REPOSITORY_URL,
  REQUEST_RESPONSE_DAYS,
  CONFIRM_LINK_DAYS,
  RESET_LINK_MINUTES,
  SERVICE_NAME,
  SESSION_DAYS,
} from "@/lib/legal";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: `Política de Privacidade · ${SERVICE_NAME}` },
      {
        name: "description",
        content: `Como o ${SERVICE_NAME} trata seus dados pessoais, com base na LGPD: o que coletamos, por quê, por quanto tempo e como exercer seus direitos.`,
      },
    ],
  }),
  component: PrivacyPolicy,
});

const { childAgeLimit, adultAge } = AGE_POLICY;

const summary = (
  <>
    <p>
      <strong>Em resumo:</strong>
    </p>
    <ul>
      <li>O {SERVICE_NAME} é um projeto pessoal de código aberto, sem uma empresa por trás.</li>
      <li>Coletamos só o necessário para sua conta funcionar e para manter o serviço seguro.</li>
      <li>
        Não há anúncios, ferramentas de análise (analytics) nem rastreadores de terceiros. Não
        vendemos nem alugamos seus dados.
      </li>
      <li>No modo convidado, não há cadastro e seu progresso fica apenas no seu navegador.</li>
      <li>
        Você pode baixar uma cópia dos seus dados ou excluir sua conta a qualquer momento, pelo
        próprio app.
      </li>
    </ul>
  </>
);

const sections: LegalSection[] = [
  {
    id: "quem-somos",
    title: "Quem somos e a quem esta política se aplica",
    content: (
      <>
        <p>
          Esta Política de Privacidade explica como o <strong>{SERVICE_NAME}</strong>, aplicativo
          gratuito para aprender xadrez (site e aplicativo instalável, PWA), trata dados pessoais,
          nos termos da Lei Geral de Proteção de Dados Pessoais (LGPD, Lei nº 13.709/2018) e do
          Marco Civil da Internet (Lei nº 12.965/2014).
        </p>
        <p>
          O {SERVICE_NAME} não é uma empresa: é um projeto de código aberto e gratuito, criado e
          mantido por uma pessoa física. O controlador dos dados, ou seja, quem decide como e por
          que eles são tratados (LGPD, art. 5º, VI), é essa pessoa:{" "}
          <strong>{CONTROLLER.name}</strong>. Quando dizemos “nós”, é a ela que nos referimos.
        </p>
        <p>
          O código é público: qualquer pessoa pode conferir no{" "}
          <a href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer">
            GitHub
          </a>{" "}
          como o app trata os dados. Quem contribui com o código não ganha, por isso, acesso aos
          dados dos usuários. Esta Política vale apenas para este site. Se outra pessoa hospedar a
          própria cópia do projeto, ela é a responsável pelos dados tratados lá.
        </p>
        <p>
          Ela vale para quem usa o app com conta ou como convidado. Leia-a junto com os{" "}
          <Link to="/terms">Termos de Uso</Link> e a <Link to="/cookies">Política de Cookies</Link>.
        </p>
      </>
    ),
  },
  {
    id: "canal-de-contato",
    title: "Canal de contato sobre dados pessoais",
    content: (
      <>
        <p>
          Para pedidos, dúvidas e reclamações sobre seus dados, escreva para{" "}
          <EmailLink address={CONTACT_EMAIL} />. Quem responde é {CONTROLLER.name}, que mantém o
          projeto.
        </p>
        <p>
          Por ser mantido por uma pessoa física, o projeto se enquadra como agente de tratamento de
          pequeno porte, que não precisa nomear um Encarregado (DPO), mas deve oferecer este canal
          (Resolução CD/ANPD nº 2/2022, arts. 2º, I, e 11, § 1º).
        </p>
        <p>
          Não envie dados pessoais pelas <em>issues</em> do GitHub: elas são públicas. Use-as só
          para relatar erros e sugerir melhorias.
        </p>
      </>
    ),
  },
  {
    id: "dados",
    title: "Quais dados tratamos",
    content: (
      <>
        <h3>Se você cria uma conta</h3>
        <ul>
          <li>
            <strong>Dados da conta:</strong> nome, e-mail e senha. A senha nunca é guardada como
            texto: armazenamos apenas um hash criptográfico (algoritmo scrypt, com salt), do qual
            não é possível recuperá-la. Também guardamos as datas de criação e de atualização da
            conta e se o e-mail já foi confirmado.
          </li>
          <li>
            <strong>Registro de aceite:</strong> a versão dos Termos de Uso e desta Política que
            você aceitou e a data e hora do aceite.
          </li>
          <li>
            <strong>Sessões:</strong> quando você entra na conta, criamos uma sessão. O seu
            navegador guarda um identificador de sessão em um cookie protegido; no servidor,
            guardamos para cada sessão o endereço IP, o navegador e o sistema operacional informados
            pelo seu dispositivo (user agent) e as datas de criação, de renovação e de expiração.
          </li>
          <li>
            <strong>Progresso de aprendizagem</strong>, sincronizado com a sua conta: o perfil que
            você preenche ao começar (nome escolhido, nível, objetivo e minutos por dia), XP,
            sequência de dias (streak), lições concluídas, tentativas e rating nos puzzles,
            resultados das partidas contra os bots, progresso no Vault e nas aberturas, itens salvos
            da biblioteca, atividade recente e a preferência de som.
          </li>
        </ul>

        <h3>Para todos, com ou sem conta</h3>
        <ul>
          <li>
            <strong>Registros de acesso:</strong> como todo serviço na internet, nossos servidores
            registram cada acesso: endereço IP, data e hora, a requisição feita (por exemplo, a
            página ou função chamada), o resultado e o user agent. Esses registros servem à
            segurança do serviço (veja{" "}
            <Link to="/privacy" hash="finalidades">
              finalidades
            </Link>{" "}
            e{" "}
            <Link to="/privacy" hash="retencao">
              prazos
            </Link>
            ).
          </li>
          <li>
            <strong>Controle de abuso:</strong> para limitar tentativas repetidas (por exemplo, de
            login), contamos, em janelas de até um dia, quantas requisições partem de cada endereço
            IP: guardamos o IP, a função usada, a contagem e o horário da última tentativa. Também
            contamos, por conta, as tentativas de login e os e-mails de confirmação do endereço e de
            recuperação de senha; nesses contadores, o e-mail (em alguns, junto com o IP) é
            substituído por um código derivado dele (hash com chave), que não permite lê-lo.
          </li>
        </ul>

        <h3>No modo convidado</h3>
        <p>
          Sem conta, seu progresso é salvo somente no armazenamento local (localStorage) do
          navegador, no seu dispositivo. Ele não é enviado aos nossos servidores e nós não temos
          acesso a ele. Se depois você criar uma conta ou entrar em uma, o app junta esse progresso
          à conta, e a partir daí ele passa a ser tratado como descrito acima.
        </p>
        <p>
          Quem usa conta tem o progresso guardado no nosso servidor, e não no armazenamento local do
          navegador.
        </p>

        <h3>O que não coletamos</h3>
        <ul>
          <li>
            Dados pessoais sensíveis (LGPD, art. 5º, II), documentos como CPF, data de nascimento ou
            fotos.
          </li>
          <li>Localização, contatos, câmera ou microfone.</li>
          <li>Dados de pagamento: o serviço é gratuito.</li>
          <li>
            Dados para publicidade ou estatísticas de uso: não usamos ferramentas de análise,
            anúncios, pixels de redes sociais nem rastreadores de terceiros.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "finalidades",
    title: "Para que usamos os dados e com qual base legal",
    content: (
      <>
        <p>
          Usamos cada dado apenas para finalidades determinadas e informadas aqui, e só na medida
          necessária (LGPD, art. 6º, I a III). Cada uso tem uma base legal do art. 7º da LGPD:
        </p>
        <LegalTable
          caption="Finalidades do tratamento e bases legais"
          columns={["Finalidade", "Dados", "Base legal (LGPD, art. 7º)"]}
          rows={[
            [
              "Criar e manter sua conta e autenticar você",
              "Nome, e-mail, hash da senha, sessões",
              "Execução de contrato (inciso V): são necessários para prestar o serviço que você pediu.",
            ],
            [
              "Sincronizar e mostrar seu progresso em qualquer dispositivo",
              "Progresso de aprendizagem e perfil",
              "Execução de contrato (inciso V).",
            ],
            [
              "Registrar e comprovar o aceite dos documentos legais",
              "Versão aceita, data e hora do aceite",
              "Execução de contrato (inciso V) e exercício regular de direitos (inciso VI).",
            ],
            [
              "Proteger contas e o serviço: prevenir fraudes, ataques, abuso e criação automatizada de contas, e investigar incidentes",
              "Endereço IP, user agent, registros de acesso, contadores de tentativas, dados das sessões",
              "Legítimo interesse (inciso IX), avaliado conforme o art. 10, como explicado abaixo.",
            ],
            [
              "Confirmar que o e-mail da conta é seu, com um link enviado a ele",
              "E-mail e se ele já foi confirmado",
              "Execução de contrato (inciso V): é por esse e-mail que você recupera o acesso à conta. Você pode usar a conta sem confirmar.",
            ],
            [
              "Recuperar sua senha e avisar você quando ela mudar, por e-mail",
              "E-mail, código de recuperação (guardado só como hash)",
              "Execução de contrato (inciso V). Só enviamos e-mails ligados à conta e à segurança dela, nunca publicidade.",
            ],
            [
              "Atender seus pedidos como titular e falar com você sobre a conta",
              "E-mail e o conteúdo do pedido",
              "Cumprimento de obrigação legal (inciso II) e execução de contrato (inciso V).",
            ],
          ]}
        />
        <h3>Legítimo interesse e o seu equilíbrio</h3>
        <p>
          A segurança é uma finalidade legítima, concreta e do seu próprio interesse: protege a sua
          conta e o funcionamento do serviço (art. 10, I e II). Usamos apenas o mínimo necessário
          (IP e user agent), por prazos curtos, não usamos esses dados para traçar perfis nem para
          publicidade, e você é informado aqui (art. 10, §§ 1º e 2º). É um uso que você pode
          razoavelmente esperar de qualquer serviço on-line. Você pode se opor a esse tratamento
          (art. 18, § 2º); avaliaremos o pedido, mas parte dele é indispensável para manter o
          serviço seguro para todos.
        </p>
        <h3>Consentimento</h3>
        <p>
          Hoje nenhum tratamento depende do seu consentimento. Se no futuro oferecermos um recurso
          opcional que dependa dele (por exemplo, e-mails de novidades ou estatísticas de uso),
          pediremos o consentimento antes, de forma específica e destacada, e você poderá revogá-lo
          a qualquer momento, de forma gratuita e fácil (art. 8º, § 5º), sem perder o acesso ao
          restante do serviço.
        </p>
        <p>
          Não tomamos decisões unicamente automatizadas que afetem seus interesses (art. 20). O
          rating dos puzzles e as sugestões de lições são apenas recursos de aprendizagem.
        </p>
      </>
    ),
  },
  {
    id: "criancas-e-adolescentes",
    title: "Crianças e adolescentes",
    content: (
      <>
        <p>
          Xadrez é para todas as idades, e o tratamento de dados de crianças e adolescentes segue o
          seu melhor interesse (LGPD, art. 14, e Estatuto da Criança e do Adolescente). Nossas
          regras:
        </p>
        <ul>
          <li>
            <strong>A partir de {adultAge} anos:</strong> você pode criar sua conta por conta
            própria.
          </li>
          <li>
            <strong>
              De {childAgeLimit} a {adultAge - 1} anos (adolescentes):
            </strong>{" "}
            a conta só pode ser criada com a autorização da mãe, do pai ou do responsável legal, que
            deve ler estes documentos com o adolescente. Nesse caso, tratamos os dados com base na
            execução do contrato, sempre no melhor interesse do adolescente (Enunciado CD/ANPD nº
            1/2023).
          </li>
          <li>
            <strong>Menores de {childAgeLimit} anos (crianças):</strong> não podem criar uma conta
            própria. Podem usar o app no <strong>modo convidado</strong>, sem cadastro e com o
            progresso só no dispositivo, ou por meio de uma conta criada pela mãe, pelo pai ou pelo
            responsável legal, em nome e com o e-mail do próprio responsável, que a administra e
            acompanha o uso. Ao criar essa conta e permitir que a criança a use, o responsável dá o
            consentimento específico e em destaque exigido pelo art. 14, § 1º, da LGPD para o
            tratamento dos dados de progresso gerados pela criança. Ele pode revogar esse
            consentimento a qualquer momento, excluindo a conta no app ou escrevendo para o nosso
            e-mail de contato.
          </li>
        </ul>
        <p>
          Não condicionamos o uso do app ao fornecimento de mais dados do que o estritamente
          necessário (art. 14, § 4º): a conta pede apenas nome, e-mail e senha. Recomendamos usar só
          o primeiro nome ou um apelido. Não mostramos anúncios e não criamos perfis de
          comportamento. Se soubermos que uma criança com menos de {childAgeLimit} anos criou uma
          conta própria sem o consentimento de um responsável, excluiremos a conta e os dados
          ligados a ela. Responsáveis podem pedir acesso aos dados ou a exclusão deles a qualquer
          momento pelo e-mail <EmailLink address={CONTACT_EMAIL} />.
        </p>
        <LegalCallout title="Em palavras simples, para crianças e adolescentes">
          <ul>
            <li>
              Tem menos de {childAgeLimit} anos? Jogue como convidado ou peça para um adulto
              responsável criar a conta para você.
            </li>
            <li>
              Tem entre {childAgeLimit} e {adultAge - 1} anos? Mostre esta página para sua mãe, seu
              pai ou responsável e só crie a conta com a permissão deles.
            </li>
            <li>
              Guardamos só o necessário: seu nome, seu e-mail e o seu progresso no xadrez. Não
              mostramos anúncios e não vendemos seus dados.
            </li>
            <li>Você ou seu responsável podem apagar tudo quando quiserem.</li>
          </ul>
        </LegalCallout>
      </>
    ),
  },
  {
    id: "compartilhamento",
    title: "Com quem compartilhamos",
    content: (
      <>
        <p>
          Não vendemos, alugamos nem cedemos seus dados para anunciantes, corretores de dados ou
          redes sociais. Compartilhamos dados apenas nestes casos (art. 9º, V):
        </p>
        <ul>
          <li>
            <strong>Prestadores de serviço:</strong> o app depende destas empresas, que tratam os
            dados para que o serviço funcione (operadores, LGPD, arts. 5º, VII, e 39):
            <ul>
              {SERVICE_PROVIDERS.map((provider) => (
                <li key={provider.name}>
                  <strong>{provider.name}</strong>: {provider.role} (
                  <a href={provider.privacyUrl} target="_blank" rel="noopener noreferrer">
                    política de privacidade
                  </a>
                  ).
                </li>
              ))}
            </ul>
            Usamos os planos gratuitos delas, regidos pelos termos padrão de cada uma. Elas também
            podem manter registros técnicos próprios, como o endereço IP de quem acessa, conforme as
            políticas acima. A opção da Vercel que permite usar o conteúdo dos projetos para treinar
            inteligência artificial fica desativada neste projeto.
          </li>
          <li>
            <strong>Autoridades:</strong> quando a lei exigir ou houver ordem judicial ou requisição
            de autoridade competente. Registros de acesso só são fornecidos mediante ordem judicial
            (Marco Civil da Internet, arts. 10 e 15, § 3º).
          </li>
          <li>
            <strong>Mudança de responsável:</strong> se a manutenção deste site passar para outra
            pessoa ou organização, os dados poderão passar a ela, que ficará obrigada a respeitar
            esta Política. Avisaremos você no app com antecedência, para que possa exportar seus
            dados e excluir a conta antes, se preferir.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "transferencia-internacional",
    title: "Transferência internacional de dados",
    content: (
      <>
        <p>
          A API e o banco de dados, onde ficam sua conta e seu progresso, estão configurados para
          funcionar em {HOSTING_REGION}. Mas as empresas que prestam esses serviços têm sede em
          outro país ({PROVIDERS_COUNTRY}) e podem tratar dados lá e em outros países onde operam:
          por exemplo, registros técnicos de acesso, a página entregue pelo servidor mais próximo de
          você ou os e-mails de confirmação do endereço e de recuperação de senha.
        </p>
        <p>
          Essa transferência ocorre porque é necessária para prestar o serviço que você pediu (LGPD,
          art. 33, IX, combinado com o art. 7º, V). Se você prefere que nenhum dado de conta ou de
          progresso saia do seu dispositivo, use o modo convidado; mesmo nele, os registros técnicos
          de acesso existem. Você pode pedir mais informações pelo nosso e-mail de contato.
        </p>
      </>
    ),
  },
  {
    id: "retencao",
    title: "Por quanto tempo guardamos os dados",
    content: (
      <>
        <p>
          Guardamos os dados apenas pelo tempo necessário para cada finalidade. Depois, eles são
          eliminados, salvo quando a lei autorizar a conservação (LGPD, arts. 15 e 16).
        </p>
        <LegalTable
          caption="Prazos de retenção"
          columns={["Dados", "Por quanto tempo"]}
          rows={[
            [
              "Conta, progresso e registro de aceite",
              "Enquanto a conta existir. Ao excluir a conta, eles são apagados na hora.",
            ],
            [
              "Sessões",
              `Até você sair da conta ou a sessão expirar (${SESSION_DAYS} dias, renovados enquanto você usa o app); as vencidas são apagadas em até ${RATE_LIMIT_RECORD_MAX_HOURS} horas. Também são apagadas com a conta.`,
            ],
            [
              "Contadores de tentativas (controle de abuso)",
              `Cada contador vale por uma janela de 1 minuto a 1 dia; registros vencidos são apagados em até ${RATE_LIMIT_RECORD_MAX_HOURS} horas.`,
            ],
            [
              "Confirmação do e-mail",
              `O link vale por ${CONFIRM_LINK_DAYS} dias e não fica guardado no nosso banco de dados; a conta registra apenas se o e-mail foi confirmado. O serviço de envio guarda a mensagem e o registro de envio por até ${EMAIL_LOG_RETENTION_DAYS} dias.`,
            ],
            [
              "Recuperação de senha",
              `O link vale por ${RESET_LINK_MINUTES} minutos e uma única vez; o código dele é apagado ao ser usado ou em até ${RATE_LIMIT_RECORD_MAX_HOURS} horas depois de vencer. O serviço de envio guarda a mensagem e o registro de envio por até ${EMAIL_LOG_RETENTION_DAYS} dias.`,
            ],
            [
              "Registros de acesso",
              `Até ${ACCESS_LOG_RETENTION_DAYS} dias, e depois são apagados. Só os guardamos por mais tempo se houver ordem judicial ou pedido formal de autoridade (Marco Civil da Internet, art. 15, §§ 1º e 2º), ou se forem necessários para investigar um incidente ou defender direitos em um processo.`,
            ],
            [
              "Backups",
              `Até ${BACKUP_RETENTION_DAYS} dias. Dados excluídos podem permanecer em backups até que sejam sobrescritos nesse prazo; ficam isolados e não são usados para nenhuma outra finalidade.`,
            ],
            [
              "Progresso no modo convidado",
              "No seu navegador, até você limpar os dados do site. Nós não temos acesso a ele.",
            ],
          ]}
        />
      </>
    ),
  },
  {
    id: "direitos",
    title: "Seus direitos e como exercê-los",
    content: (
      <>
        <p>Como titular dos dados, você tem direito a (LGPD, art. 18):</p>
        <ul>
          <li>confirmar se tratamos seus dados e acessá-los;</li>
          <li>corrigir dados incompletos, inexatos ou desatualizados;</li>
          <li>
            pedir a anonimização, o bloqueio ou a eliminação de dados desnecessários, excessivos ou
            tratados em desacordo com a LGPD;
          </li>
          <li>
            receber seus dados em formato estruturado para levá-los a outro serviço (portabilidade);
          </li>
          <li>pedir a eliminação dos seus dados e a exclusão da conta;</li>
          <li>
            saber com quem compartilhamos seus dados (veja{" "}
            <Link to="/privacy" hash="compartilhamento">
              compartilhamento
            </Link>
            );
          </li>
          <li>
            ser informado sobre a possibilidade de não dar consentimento e suas consequências, e
            revogar um consentimento dado;
          </li>
          <li>
            opor-se a um tratamento feito com base em outra hipótese legal, se ele descumprir a
            LGPD;
          </li>
          <li>
            apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD), em{" "}
            <a href={ANPD_URL} target="_blank" rel="noopener noreferrer">
              gov.br/anpd
            </a>
            .
          </li>
        </ul>
        <h3>No próprio app</h3>
        <ul>
          <li>
            <strong>Acesso e portabilidade:</strong> em <em>Progress</em>, seção{" "}
            <em>Account &amp; privacy</em>, use <em>Export my data</em> para baixar um arquivo JSON
            com os dados da sua conta e o seu progresso.
          </li>
          <li>
            <strong>Exclusão:</strong> no mesmo lugar, <em>Delete account</em> (com a confirmação da
            sua senha) apaga imediatamente sua conta, suas sessões e seu progresso. Registros de
            acesso e backups são apagados nos{" "}
            <Link to="/privacy" hash="retencao">
              prazos indicados acima
            </Link>
            .
          </li>
          <li>
            <strong>Correção:</strong> você pode refazer seu perfil de aprendizagem no app. Para
            corrigir outros dados, como nome ou e-mail, escreva para o nosso e-mail de contato.
          </li>
        </ul>
        <h3>Por e-mail</h3>
        <p>
          Para qualquer outro pedido, escreva para <EmailLink address={CONTACT_EMAIL} /> a partir do
          e-mail da sua conta, para que possamos confirmar que o pedido é seu. O atendimento é
          gratuito (art. 18, § 5º). Respondemos em até {REQUEST_RESPONSE_DAYS} dias, contados do
          pedido (art. 19, II). Se não pudermos atender de imediato, diremos o motivo (art. 18, §
          4º).
        </p>
      </>
    ),
  },
  {
    id: "seguranca",
    title: "Como protegemos seus dados",
    content: (
      <>
        <p>
          Adotamos medidas técnicas e administrativas de segurança (LGPD, arts. 46 e 47), entre
          elas:
        </p>
        <ul>
          <li>conexões sempre criptografadas (HTTPS/TLS);</li>
          <li>senhas guardadas apenas como hash scrypt com salt;</li>
          <li>
            cookie de sessão inacessível a scripts (HttpOnly), enviado só por conexão segura
            (Secure) e com SameSite;
          </li>
          <li>
            proteção contra falsificação de requisições (CSRF) e verificação da origem das
            requisições;
          </li>
          <li>limite de tentativas contra força bruta e abuso;</li>
          <li>
            acesso à infraestrutura restrito ao responsável pelo projeto, com o menor privilégio
            possível;
          </li>
          <li>backups periódicos para recuperação em caso de falha.</li>
        </ul>
        <p>
          Nenhum sistema é totalmente imune a falhas. Se ocorrer um incidente de segurança que possa
          causar risco ou dano relevante a você, comunicaremos a ANPD e as pessoas afetadas, na
          forma e no prazo da regulamentação (LGPD, art. 48, e Resolução CD/ANPD nº 15/2024),
          informando o que aconteceu, quais dados foram afetados, os riscos e as medidas tomadas.
        </p>
        <p>
          Você também ajuda: use uma senha forte e exclusiva para este serviço e saia da conta em
          dispositivos compartilhados.
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies e armazenamento no navegador",
    content: (
      <p>
        Usamos apenas cookies e armazenamento estritamente necessários: os cookies de sessão e de
        segurança (para quem entra na conta), o armazenamento local com seu progresso e preferências
        e o cache do app para uso offline. Não há cookies de publicidade, de análise ou de
        terceiros. Os detalhes estão na <Link to="/cookies">Política de Cookies</Link>.
      </p>
    ),
  },
  {
    id: "links-externos",
    title: "Links para sites de terceiros",
    content: (
      <p>
        A biblioteca indica livros, vídeos e sites de terceiros (como Lichess e YouTube). Eles só
        são abertos se você clicar, e a partir daí valem os termos e as políticas de privacidade
        desses sites, sobre os quais não temos controle. Não enviamos seus dados a eles.
      </p>
    ),
  },
  {
    id: "principios",
    title: "Nossos compromissos",
    content: (
      <>
        <p>Seguimos os princípios do art. 6º da LGPD. Na prática, isso significa:</p>
        <ul>
          <li>
            <strong>Finalidade, adequação e necessidade:</strong> só coletamos o que o app precisa
            para funcionar e ser seguro, e só usamos para isso.
          </li>
          <li>
            <strong>Livre acesso, qualidade e transparência:</strong> você vê, exporta e corrige
            seus dados, e esta Política descreve tudo o que fazemos com eles.
          </li>
          <li>
            <strong>Segurança e prevenção:</strong> as{" "}
            <Link to="/privacy" hash="seguranca">
              medidas de segurança
            </Link>{" "}
            protegem os dados desde a concepção do serviço.
          </li>
          <li>
            <strong>Não discriminação:</strong> nunca usamos dados para fins discriminatórios,
            ilícitos ou abusivos.
          </li>
          <li>
            <strong>Responsabilização e prestação de contas:</strong> mantemos registro das nossas
            práticas e podemos demonstrar o cumprimento da LGPD.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "alteracoes",
    title: "Alterações desta Política",
    content: (
      <p>
        Podemos atualizar esta Política para refletir mudanças no serviço ou na lei. A data e a
        versão no topo da página indicam a versão em vigor. Se a mudança for relevante, avisaremos
        no app antes de ela valer e, quando for o caso, pediremos que você leia e aceite a nova
        versão para continuar usando a conta. Versões anteriores podem ser consultadas no histórico
        do repositório no GitHub ou pedidas por e-mail.
      </p>
    ),
  },
  {
    id: "contato",
    title: "Contato e reclamações",
    content: (
      <>
        <p>
          Fale com {CONTROLLER.name}, que criou e mantém o projeto, pelo e-mail{" "}
          <EmailLink address={CONTACT_EMAIL} />.
        </p>
        <p>
          Se achar que seu pedido não foi bem atendido, você pode reclamar à ANPD em{" "}
          <a href={ANPD_URL} target="_blank" rel="noopener noreferrer">
            gov.br/anpd
          </a>
          .
        </p>
      </>
    ),
  },
];

function PrivacyPolicy() {
  return <LegalPage document="privacy" summary={summary} sections={sections} />;
}
