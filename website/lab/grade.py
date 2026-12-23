import ast
def grade(item, fault=False):
 code, rows=item
 stage='before'
 def no(reason):return {'stage':stage,'error':reason}
 try:
  if type(code)!=str or not code.isascii() or len(code)>1024:return no('text')
  try:tree=ast.parse(code)
  except (SyntaxError,ValueError,RecursionError):return no('syntax')
  if sum(1 for n in ast.walk(tree))>96:return no('count')
  def depth(node,left):
   return left>0 and all(depth(c,left-1) for c in ast.iter_child_nodes(node))
  if not depth(tree,16):return no('depth')
  if len(tree.body)!=1 or type(tree.body[0])!=ast.FunctionDef:return no('function')
  f=tree.body[0];a=f.args
  if (f.name!='solve' or f.decorator_list or f.returns or getattr(f,'type_params',[]) or len(f.body)!=1 or
       type(f.body[0])!=ast.Return or a.defaults or a.vararg or a.kwarg or a.kwonlyargs or a.posonlyargs or
       not 1<=len(a.args)<=3 or any(v.annotation for v in a.args)):return no('signature')
  names={v.arg for v in a.args}
  if len(names)!=len(a.args) or any(n.startswith('_') for n in names):return no('signature')
  def small(x):return type(x)==int and abs(x)<=1000000
  def valid(x):
   if type(x)==ast.Name:return type(x.ctx)==ast.Load and x.id in names
   if type(x)==ast.Constant:return small(x.value)
   if type(x)==ast.UnaryOp:return type(x.op)==ast.USub and type(x.operand)==ast.Constant and small(x.operand.value)
   if type(x)==ast.BinOp:return type(x.op) in (ast.Add,ast.Sub) and valid(x.left) and valid(x.right)
   if type(x)==ast.IfExp:return valid(x.body) and valid(x.orelse) and valid(x.test)
   if type(x)==ast.Compare:return valid(x.left) and all(type(op) in (ast.Lt,ast.LtE,ast.Gt,ast.GtE,ast.Eq,ast.NotEq) for op in x.ops) and all(map(valid,x.comparators))
   return False
  if not valid(f.body[0].value):return no('expression')
  if type(rows)!=list or not 1<=len(rows)<=16 or any(type(r)!=list or len(r)!=len(names) or not all(map(small,r)) for r in rows):return no('inputs')
  stage='run'
  space={'__builtins__':{}}
  exec(compile(tree,'<fixed-exercise>','exec'),space)
  if fault:raise RuntimeError('injected by fixture')
  got=[space['solve'](*r) for r in rows]
  return {'stage':stage,'values':got} if all(type(v)==int for v in got) else no('result')
 except Exception:return no('unexpected')
