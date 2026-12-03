# Assistente Axon

O botão flutuante **Axon** substitui o assistente flutuante anterior no Passômetro. O painel começa no paciente em foco na sessão AXON e permite alternar entre os pacientes ativos já carregados. Exibe história clínica e diagnósticos, medicações e alergias, exames e condutas/metas. É uma projeção local dos dados já carregados, sem nova busca, persistência, edição ou chamada de inteligência artificial. Não há compartilhamento externo de prontuário, cópia automática ou upload.

Em **Round da unidade**, o assistente mostra todos os pacientes ativos já carregados no Passômetro, mesmo com filtros, sem um limite fixo de dez. **Analisar todos** exibe sinais e lacunas por caso. Selecione um leito para abrir o prontuário, conversar ou preparar seu rascunho individual. As marcações de revisão são temporárias e a conversa anterior não aparece ao trocar de paciente.

Ao abrir o botão flutuante, o Axon analisa automaticamente o paciente em foco e atualiza a análise ao navegar para outro leito. O painel pode ficar aberto enquanto você navega. A seleção no round também muda o leito em foco no Passômetro. Em **Análise automática do paciente**, o Axon também interpreta perguntas por tema no navegador com o Motor Clínico do AXON, sinaliza achados e lacunas, consulta a biblioteca local de diretrizes e monta um rascunho de monitorização e reavaliação para as próximas 12 horas. Links das referências são abertos separadamente; a busca local não envia perguntas nem contexto do caso. A conversa temporária é descartada ao fechar ou trocar de paciente. Não é um chat de IA generativa, não grava no prontuário e não executa condutas.

Abra **Treinamento com casos fictícios** no painel flutuante ou **Ferramentas → Axon · Treinamento** para acessar a página de treinamento. O modo guiado não exige conta OpenAI. A página de treinamento usa apenas cenários fictícios do catálogo. Não há campo livre, anexos, persistência de conversa ou integração com a memória do dot do ChatGPT.

## Piloto opcional com a API OpenAI

Configure no servidor, inicialmente só no ambiente de prévia:

- `DAATH_OPENAI_API_KEY`: chave de um projeto de API OpenAI dedicado. Não use prefixo `VITE_` nem coloque a chave no GitHub.
- `DAATH_PILOT_USER_IDS`: IDs de usuários AXON autorizados para o piloto, separados por vírgula. Deixe vazio para desativar o envio à API.
- `DAATH_OPENAI_MODEL`: opcional; o padrão é `gpt-5.4-mini`.

A função exige o login AXON pelo middleware Supabase existente. Apenas os dois identificadores do catálogo entram na função e apenas os textos de simulação são enviados à API. O token de login e o ID do usuário não são enviados à OpenAI. A chamada usa `store: false`. Isso não significa ausência de todos os registros operacionais do provedor. Para contas sem acesso ao piloto, sem chave ou se a chamada falhar, aparece um exemplo local, identificado como **Exemplo guiado**.

Antes de ampliar o piloto, configure alertas de gasto no projeto de API e aplique limites de requisições no ambiente publicado.

## PubMed e perguntas de estudo

No painel flutuante, **Buscar no PubMed** mostra título, autoria, revista, data, PMID e link. O assunto sugerido usa termos médicos fixos, sem colocar texto do prontuário na consulta. A pesquisa pode ser editada com termos bibliográficos. A consulta usa NCBI E-utilities e, se necessário, o índice MED do Europe PMC; sem retorno, o painel informa que não conseguiu pesquisar. A variável de servidor `NCBI_API_KEY` é opcional.

Perguntas digitadas continuam recebendo primeiro a resposta local. Para uma resposta livre, **Resposta ampliada com IA (caso fictício)** mostra exatamente a pergunta, o tema e os sinais que serão enviados, e exige confirmação por pergunta. Usa o provedor já configurado no AXON; sem credencial válida não há resposta generativa. Não envie informações reais. Os artigos são referências para leitura e não representam validação de uma conduta.
