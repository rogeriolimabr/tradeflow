import { BarChart3, History, House, ShieldCheck, Smartphone, UserCog, Boxes, Truck, ShoppingCart, Warehouse, ArrowLeftRight, ClipboardList, AlertTriangle as Alerta, Building2, Camera, Clock, ClipboardCheck, KeyRound, MapPinned, Package, Route, Store, Tag, UserRound, Users, Zap } from 'lucide-react';

/** Traduz o nome de ícone declarado nos módulos para o ícone lucide. Acrescente aqui ícones novos. */
const ICONES = { predio: Building2, grupo: Users, pessoa: UserRound, loja: Store, etiqueta: Tag, caixa: Package, chave: KeyRound, acao: Zap,
  mapa: Route, visita: MapPinned, checklist: ClipboardCheck, camara: Camera, relogio: Clock,
  inicio: House, relatorio: BarChart3, qualidade: ShieldCheck, historico: History, conta: UserCog, telemovel: Smartphone,
  caminhao: Truck, carrinho: ShoppingCart, armazem: Warehouse, movimento: ArrowLeftRight, lista: ClipboardList, alerta: Alerta };

export function icone(nome, padrao = Boxes) {
  return ICONES[nome] ?? padrao;
}

export function iconeDoRecurso(def) {
  return icone(def?.icone);
}
