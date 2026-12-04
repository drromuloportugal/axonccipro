# Axon no balão flutuante

O balão da versão em produção preserva os recursos anteriores. A nova área acompanha o paciente em foco no Passômetro e tem análise local, PubMed e um campo próprio para perguntas. A resposta ampliada usa a função de IA do Supabase já utilizada nesta edição do AXON.

## PubMed e perguntas de estudo

No painel flutuante, **Buscar no PubMed** mostra título, autoria, revista, data, PMID e link. O assunto sugerido usa termos médicos fixos, sem colocar texto do prontuário na consulta. A pesquisa pode ser editada com termos bibliográficos. A consulta usa NCBI E-utilities e, se necessário, o índice MED do Europe PMC; sem retorno, o painel informa que não conseguiu pesquisar. A variável de servidor `NCBI_API_KEY` é opcional.

Perguntas digitadas continuam recebendo primeiro a resposta local. Para uma resposta livre, **Resposta ampliada com IA (caso fictício)** mostra exatamente a pergunta, o tema e os sinais que serão enviados, e exige confirmação por pergunta. Usa o provedor já configurado no AXON; sem credencial válida não há resposta generativa. Não envie informações reais. Os artigos são referências para leitura e não representam validação de uma conduta.

## FASTHUG MAIDENS

O botão no quadro flutuante abre os 14 itens do mnemônico original para UTI adulta, com achados documentados, lacunas e ações a conferir. Cada item de revisão mostra suas referências. Os resultados são locais; não gravam nem executam condutas e não atribuem conformidade apenas por encontrar menção no prontuário. É possível filtrar só prioridades e itens a conferir.

## Voz no balão flutuante

Abra **Conversar por voz** no leito fictício em foco e confirme a simulação. A voz por turnos grava até 30 segundos, usa o serviço de voz Gemini já existente para transcrição e fala, e o motor local para responder, sem chamar o fluxo de registro por voz. A voz contínua usa OpenAI Realtime via WebRTC e exige `AXON_OPENAI_REALTIME_API_KEY` no servidor da Vercel. Opcional: `AXON_REALTIME_USER_IDS` para restringir o piloto e `AXON_OPENAI_REALTIME_MODEL` para selecionar o modelo. Não coloque a chave no cliente ou no GitHub. A sessão contínua envia apenas o áudio e a projeção mostrada no painel, sem nome/identificador e sem ferramentas de escrita. Trocar de leito, fechar ou sair da página encerra o microfone.

## Limpar o quadro

**Limpar tudo** apaga o estado temporário do painel: conversas, análises locais, buscas, rascunhos, seleções de checklist e sessão de voz. O balão permanece aberto e nenhum prontuário é alterado. O resultado não volta automaticamente para o mesmo leito até escolher **Analisar novamente**. A troca de leito inicia uma nova leitura. Dados que já tenham sido enviados a um provedor não são apagados desse provedor por esse botão.
