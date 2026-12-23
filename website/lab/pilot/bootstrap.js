// Pilot only, inside the existing disposable worker. Pyodide 0.29.3 imports
// these stdlib dependencies together during its synchronous core bootstrap.
// Split the work at actual imports so a pending termination can take effect.
// No messages, shared interpreter, user input or new Python globals.
{
  const create = _createPyodideModule;
  _createPyodideModule = async settings => {
    _createPyodideModule = create;
    const module = await create(settings);
    for (const name of ['re', 'inspect', 'typing', 'asyncio', 'zipfile']) {
      await new Promise(resolve => setTimeout(resolve, 0));
      const [failed] = module.API.rawRun("__import__('" + name + "')");
      if (failed) throw Error('bootstrap');
    }
    await new Promise(resolve => setTimeout(resolve, 0));
    return module;
  };
}
